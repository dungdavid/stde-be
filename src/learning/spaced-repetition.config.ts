/**
 * Configurable parameters for the spaced-repetition algorithm (MVP version).
 * These are intentionally not hard business rules -- adjust the values
 * below (or override this provider) as the pedagogy evolves.
 */
export interface SpacedRepetitionConfig {
  /** Interval, in days, applied after each consecutive correct review. */
  milestoneDays: number[];
  /** Interval applied immediately after an incorrect review. */
  incorrectIntervalMinutes: number;
  /** Ease factor bounds and step size. */
  easeFactor: { min: number; max: number; step: number; initial: number };
  /** Consecutive correct reviews required to reach MASTERED. */
  masteredStreakThreshold: number;
}

export const SPACED_REPETITION_CONFIG = 'SPACED_REPETITION_CONFIG';

export const defaultSpacedRepetitionConfig: SpacedRepetitionConfig = {
  milestoneDays: [1, 3, 7, 14, 30],
  incorrectIntervalMinutes: 10,
  easeFactor: { min: 1.3, max: 3.0, step: 0.1, initial: 2.5 },
  masteredStreakThreshold: 5,
};
