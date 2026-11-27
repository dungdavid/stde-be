/** XP and leveling constants. Centralized here so tuning doesn't touch business logic. */
export const XP_PER_LEVEL = 100;
export const ASSIGNMENT_COMPLETION_XP = 50;
export const QUIZ_BASE_XP = 20;
export const QUIZ_SCORE_BONUS_XP = 30; // multiplied by score ratio (0..1)

export function computeLevel(totalXp: number): number {
  return Math.floor(totalXp / XP_PER_LEVEL) + 1;
}
