/** Game tuning in one place. */

export const POINTS_PER_STEP = 10;
export const STREAK_PER_LEVEL = 5;
export const MAX_MULTIPLIER = 4;

/** Rank thresholds by total XP, ascending. */
export const RANKS = [
  { name: 'Latch', xp: 0 },
  { name: 'Flip-Flop', xp: 1000 },
  { name: 'Clocked', xp: 3000 },
  { name: 'Edge-Triggered', xp: 7500 },
  { name: 'Sequential Pro', xp: 15000 },
] as const;

export const MINUTE = 60_000;
export const BLOCK_MS = 20 * MINUTE;
export const SHORT_BREAK_MS = 5 * MINUTE;
export const LONG_BREAK_MS = 15 * MINUTE;
/** A long break follows every Nth completed block. */
export const LONG_BREAK_EVERY = 3;
