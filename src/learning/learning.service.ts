import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { LearningStatus } from '@prisma/client';
import { PaginatedResponseDto } from '../common/dto/paginated-response.dto';
import { PrismaService } from '../database/prisma.service';
import { DueReviewsQueryDto } from './dto/due-reviews-query.dto';
import { ProgressQueryDto } from './dto/progress-query.dto';
import { StartSessionDto } from './dto/start-session.dto';
import { SubmitReviewDto } from './dto/submit-review.dto';
import { SpacedRepetitionService } from './spaced-repetition.service';

interface ProgressRow {
  id: string;
  status: LearningStatus;
  correct_count: number;
  incorrect_count: number;
  ease_factor: number;
  interval_days: number;
}

@Injectable()
export class LearningService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly spacedRepetition: SpacedRepetitionService,
  ) {}

  async startSession(userId: string, dto: StartSessionDto) {
    if (dto.assignmentId) {
      const assignment = await this.prisma.assignment.findUnique({
        where: { id: dto.assignmentId },
      });
      if (!assignment) {
        throw new NotFoundException('Assignment not found');
      }
      const membership = await this.prisma.classroomMember.findUnique({
        where: {
          classroomId_studentId: { classroomId: assignment.classroomId, studentId: userId },
        },
      });
      if (!membership || !membership.isActive) {
        throw new ForbiddenException("You are not a member of this assignment's classroom");
      }
    }

    return this.prisma.learningSession.create({
      data: { userId, assignmentId: dto.assignmentId },
    });
  }

  async endSession(userId: string, sessionId: string) {
    const session = await this.prisma.learningSession.findUnique({ where: { id: sessionId } });
    if (!session || session.userId !== userId) {
      throw new NotFoundException('Learning session not found');
    }
    return this.prisma.learningSession.update({
      where: { id: sessionId },
      data: { endedAt: new Date() },
    });
  }

  async listSessions(userId: string, query: { page: number; limit: number; skip: number }) {
    const where = { userId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.learningSession.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { startedAt: 'desc' },
      }),
      this.prisma.learningSession.count({ where }),
    ]);
    return new PaginatedResponseDto(items, total, query.page, query.limit);
  }

  private async cardIdsInSet(vocabularySetId: string): Promise<string[]> {
    const rows = await this.prisma.vocabularySetCard.findMany({
      where: { vocabularySetId },
      select: { vocabularyCardId: true },
    });
    return rows.map((r) => r.vocabularyCardId);
  }

  async getProgress(userId: string, query: ProgressQueryDto) {
    const where: Record<string, unknown> = { userId };
    if (query.status) where.status = query.status;
    if (query.vocabularySetId) {
      where.vocabularyCardId = { in: await this.cardIdsInSet(query.vocabularySetId) };
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.learningProgress.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { updatedAt: 'desc' },
        include: { vocabularyCard: true },
      }),
      this.prisma.learningProgress.count({ where }),
    ]);
    return new PaginatedResponseDto(items, total, query.page, query.limit);
  }

  async getDueReviews(userId: string, query: DueReviewsQueryDto) {
    const where: Record<string, unknown> = { userId, nextReviewAt: { lte: new Date() } };
    if (query.vocabularySetId) {
      where.vocabularyCardId = { in: await this.cardIdsInSet(query.vocabularySetId) };
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.learningProgress.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { nextReviewAt: 'asc' },
        include: { vocabularyCard: true },
      }),
      this.prisma.learningProgress.count({ where }),
    ]);
    return new PaginatedResponseDto(items, total, query.page, query.limit);
  }

  async getHistory(
    userId: string,
    query: { page: number; limit: number; skip: number; vocabularyCardId?: string },
  ) {
    const where: Record<string, unknown> = { userId };
    if (query.vocabularyCardId) where.vocabularyCardId = query.vocabularyCardId;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.reviewLog.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { reviewedAt: 'desc' },
      }),
      this.prisma.reviewLog.count({ where }),
    ]);
    return new PaginatedResponseDto(items, total, query.page, query.limit);
  }

  async submitReview(userId: string, dto: SubmitReviewDto) {
    if (dto.idempotencyKey) {
      const existing = await this.prisma.reviewLog.findUnique({
        where: { idempotencyKey: dto.idempotencyKey },
      });
      if (existing) {
        return existing;
      }
    }

    const card = await this.prisma.vocabularyCard.findFirst({
      where: { id: dto.vocabularyCardId, deletedAt: null },
    });
    if (!card) {
      throw new NotFoundException('Vocabulary card not found');
    }

    if (dto.learningSessionId) {
      const session = await this.prisma.learningSession.findUnique({
        where: { id: dto.learningSessionId },
      });
      if (!session || session.userId !== userId) {
        throw new NotFoundException('Learning session not found');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.learningProgress.upsert({
        where: { userId_vocabularyCardId: { userId, vocabularyCardId: dto.vocabularyCardId } },
        update: {},
        create: { userId, vocabularyCardId: dto.vocabularyCardId },
      });

      // Lock the progress row for the duration of the transaction so that
      // concurrent review submissions for the same (user, card) pair are
      // serialized instead of racing on a stale read of ease/interval.
      const rows = await tx.$queryRaw<ProgressRow[]>`
        SELECT id, status, correct_count, incorrect_count, ease_factor, interval_days
        FROM learning_progress
        WHERE user_id = ${userId}::uuid AND vocabulary_card_id = ${dto.vocabularyCardId}::uuid
        FOR UPDATE
      `;
      const locked = rows[0];

      const transition = this.spacedRepetition.computeNext(
        {
          correctCount: locked.correct_count,
          incorrectCount: locked.incorrect_count,
          easeFactor: locked.ease_factor,
          intervalDays: locked.interval_days,
          status: locked.status,
        },
        dto.result,
      );

      await tx.learningProgress.update({
        where: { id: locked.id },
        data: {
          correctCount: transition.correctCount,
          incorrectCount: transition.incorrectCount,
          easeFactor: transition.easeFactor,
          intervalDays: transition.intervalDays,
          status: transition.status,
          nextReviewAt: transition.nextReviewAt,
          lastReviewedAt: new Date(),
        },
      });

      const reviewLog = await tx.reviewLog.create({
        data: {
          userId,
          vocabularyCardId: dto.vocabularyCardId,
          learningProgressId: locked.id,
          learningSessionId: dto.learningSessionId,
          result: dto.result,
          easeFactorBefore: locked.ease_factor,
          easeFactorAfter: transition.easeFactor,
          intervalBefore: locked.interval_days,
          intervalAfter: transition.intervalDays,
          idempotencyKey: dto.idempotencyKey,
        },
      });

      if (dto.learningSessionId) {
        await tx.learningSession.update({
          where: { id: dto.learningSessionId },
          data: { cardsReviewed: { increment: 1 } },
        });
      }

      return reviewLog;
    });
  }
}
