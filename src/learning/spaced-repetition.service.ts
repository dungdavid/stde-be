import { Inject, Injectable } from '@nestjs/common';
import { LearningStatus, ReviewResult } from '@prisma/client';
import { SPACED_REPETITION_CONFIG, SpacedRepetitionConfig } from './spaced-repetition.config';

export interface ProgressState {
  correctCount: number;
  incorrectCount: number;
  easeFactor: number;
  intervalDays: number;
  status: LearningStatus;
}

export interface ProgressTransition extends ProgressState {
  nextReviewAt: Date;
}

@Injectable()
export class SpacedRepetitionService {
  constructor(@Inject(SPACED_REPETITION_CONFIG) private readonly config: SpacedRepetitionConfig) {}

  computeNext(current: ProgressState, result: ReviewResult, now = new Date()): ProgressTransition {
    const { milestoneDays, incorrectIntervalMinutes, easeFactor, masteredStreakThreshold } =
      this.config;

    if (result === ReviewResult.INCORRECT) {
      const nextEaseFactor = Math.max(easeFactor.min, current.easeFactor - easeFactor.step);
      const intervalDays = incorrectIntervalMinutes / (60 * 24);
      return {
        correctCount: 0,
        incorrectCount: current.incorrectCount + 1,
        easeFactor: nextEaseFactor,
        intervalDays,
        status: LearningStatus.LEARNING,
        nextReviewAt: new Date(now.getTime() + incorrectIntervalMinutes * 60 * 1000),
      };
    }

    const consecutiveCorrect = current.correctCount + 1;
    const nextEaseFactor = Math.min(easeFactor.max, current.easeFactor + easeFactor.step);
    const milestoneIndex = Math.min(consecutiveCorrect, milestoneDays.length) - 1;
    const intervalDays = milestoneDays[milestoneIndex];
    const status =
      consecutiveCorrect >= masteredStreakThreshold
        ? LearningStatus.MASTERED
        : LearningStatus.LEARNING;

    return {
      correctCount: consecutiveCorrect,
      incorrectCount: current.incorrectCount,
      easeFactor: nextEaseFactor,
      intervalDays,
      status,
      nextReviewAt: new Date(now.getTime() + intervalDays * 24 * 60 * 60 * 1000),
    };
  }
}
