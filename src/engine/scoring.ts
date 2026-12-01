import { MAX_MULTIPLIER, POINTS_PER_STEP, RANKS, STREAK_PER_LEVEL } from './config';

/** multiplier = 1 + floor(streak / 5), capped at 4. */
export function multiplier(streak: number): number {
  return Math.min(MAX_MULTIPLIER, 1 + Math.floor(streak / STREAK_PER_LEVEL));
}

export type StepResult = {
  streak: number;
  gained: number;
  multiplier: number;
  /** True when this answer reached a 5-streak milestone (5, 10, 15, ...). */
  milestone: boolean;
};

/**
 * Score one step. The streak counts this answer, so the 5th correct in a row
 * already earns ×2. A wrong answer resets the streak and never removes points.
 */
export function scoreStep(streak: number, correct: boolean): StepResult {
  if (!correct) return { streak: 0, gained: 0, multiplier: 1, milestone: false };
  const s = streak + 1;
  const m = multiplier(s);
  return { streak: s, gained: POINTS_PER_STEP * m, multiplier: m, milestone: s % STREAK_PER_LEVEL === 0 };
}

export type RankInfo = {
  name: string;
  index: number;
  floor: number;
  next?: { name: string; xp: number };
  /** 0..1 progress toward the next rank (1 at max rank). */
  progress: number;
};

export function rankFor(xp: number): RankInfo {
  let i = 0;
  for (let j = 0; j < RANKS.length; j++) if (xp >= RANKS[j]!.xp) i = j;
  const cur = RANKS[i]!;
  const nxt = RANKS[i + 1];
  return {
    name: cur.name,
    index: i,
    floor: cur.xp,
    next: nxt ? { name: nxt.name, xp: nxt.xp } : undefined,
    progress: nxt ? (xp - cur.xp) / (nxt.xp - cur.xp) : 1,
  };
}
