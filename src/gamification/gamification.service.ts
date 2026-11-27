import { Injectable, Logger } from '@nestjs/common';
import { Prisma, XpReason } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { computeLevel } from './gamification.constants';

type Tx = Prisma.TransactionClient;

export interface AwardXpParams {
  userId: string;
  amount: number;
  reason: XpReason;
  sourceType: string;
  sourceId: string;
}

@Injectable()
export class GamificationService {
  private readonly logger = new Logger(GamificationService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Records an XP award idempotently: the unique (reason, sourceType, sourceId)
   * constraint on XpTransaction guarantees the same completion event can never
   * award XP twice, even under retries or concurrent requests.
   */
  async awardXp(tx: Tx, params: AwardXpParams): Promise<boolean> {
    try {
      await tx.xpTransaction.create({ data: params });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        this.logger.debug(`XP already awarded for ${params.sourceType}:${params.sourceId}`);
        return false;
      }
      throw error;
    }

    const profile = await tx.userGamificationProfile.update({
      where: { userId: params.userId },
      data: { totalXp: { increment: params.amount } },
    });

    const newLevel = computeLevel(profile.totalXp);
    if (newLevel !== profile.level) {
      await tx.userGamificationProfile.update({
        where: { userId: params.userId },
        data: { level: newLevel },
      });
    }

    return true;
  }

  /** Updates the daily streak at most once per calendar day (UTC). */
  async recordDailyActivity(tx: Tx, userId: string, now = new Date()): Promise<void> {
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const profile = await tx.userGamificationProfile.findUnique({ where: { userId } });
    if (!profile) return;

    const lastActivity = profile.lastActivityOn;
    if (lastActivity && lastActivity.getTime() === today.getTime()) {
      return; // already recorded today
    }

    const yesterday = new Date(today);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);

    const isConsecutive = !!lastActivity && lastActivity.getTime() === yesterday.getTime();
    const newStreak = isConsecutive ? profile.currentStreak + 1 : 1;

    await tx.userGamificationProfile.update({
      where: { userId },
      data: {
        currentStreak: newStreak,
        longestStreak: Math.max(newStreak, profile.longestStreak),
        lastActivityOn: today,
      },
    });
  }

  async getProfile(userId: string) {
    const profile = await this.prisma.userGamificationProfile.findUnique({ where: { userId } });
    const achievements = await this.prisma.userAchievement.findMany({
      where: { userId },
      include: { achievement: true },
      orderBy: { unlockedAt: 'desc' },
    });
    return { profile, achievements };
  }

  async unlockAchievement(tx: Tx, userId: string, achievementCode: string): Promise<void> {
    const achievement = await tx.achievement.findUnique({ where: { code: achievementCode } });
    if (!achievement) return;

    try {
      await tx.userAchievement.create({ data: { userId, achievementId: achievement.id } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return; // already unlocked
      }
      throw error;
    }

    if (achievement.xpReward > 0) {
      await this.awardXp(tx, {
        userId,
        amount: achievement.xpReward,
        reason: XpReason.ACHIEVEMENT_UNLOCK,
        sourceType: 'achievement',
        sourceId: achievement.id,
      });
    }
  }

  async evaluateStreakAchievements(tx: Tx, userId: string): Promise<void> {
    const profile = await tx.userGamificationProfile.findUnique({ where: { userId } });
    if (!profile) return;
    if (profile.currentStreak >= 7) {
      await this.unlockAchievement(tx, userId, 'STREAK_7_DAYS');
    }
    if (profile.currentStreak >= 30) {
      await this.unlockAchievement(tx, userId, 'STREAK_30_DAYS');
    }
  }
}
