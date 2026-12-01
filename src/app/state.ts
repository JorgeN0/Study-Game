import type { Mode } from '../topics/flipflops/generate';
import { FF_TYPES, type FFType } from '../topics/flipflops/solve';
import type { Difficulty } from '../topics/types';

export type Theme = 'system' | 'light' | 'dark';

export type Settings = {
  muted: boolean;
  types: FFType[];
  difficulty: Difficulty;
  mode: Mode;
  theme: Theme;
};

const MODES: Mode[] = ['rule-rush', 'tick-chain', 'waveform', 'clear-boss'];
const DIFFS: Difficulty[] = ['easy', 'medium', 'trap'];

export const defaultSettings = (): Settings => ({
  muted: false,
  types: [...FF_TYPES],
  difficulty: 'easy',
  mode: 'rule-rush',
  theme: 'system',
});

export function sanitizeSettings(raw: unknown): Settings {
  const d = defaultSettings();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Record<string, unknown>;
  const types = Array.isArray(r.types) ? FF_TYPES.filter((t) => (r.types as unknown[]).includes(t)) : d.types;
  return {
    muted: r.muted === true,
    types: types.length > 0 ? types : d.types,
    difficulty: DIFFS.includes(r.difficulty as Difficulty) ? (r.difficulty as Difficulty) : d.difficulty,
    mode: MODES.includes(r.mode as Mode) ? (r.mode as Mode) : d.mode,
    theme: r.theme === 'light' || r.theme === 'dark' ? r.theme : 'system',
  };
}

/** Stats for the current 20-minute block. */
export type BlockStats = { stepsCorrect: number; stepsTotal: number; bestStreak: number; xpGained: number };

export const emptyBlockStats = (): BlockStats => ({ stepsCorrect: 0, stepsTotal: 0, bestStreak: 0, xpGained: 0 });

export function sanitizeBlockStats(raw: unknown): BlockStats {
  const e = emptyBlockStats();
  if (!raw || typeof raw !== 'object') return e;
  const r = raw as Record<string, unknown>;
  const n = (k: keyof BlockStats) => (typeof r[k] === 'number' && Number.isFinite(r[k]) ? (r[k] as number) : 0);
  return { stepsCorrect: n('stepsCorrect'), stepsTotal: n('stepsTotal'), bestStreak: n('bestStreak'), xpGained: n('xpGained') };
}

export const MODE_INFO: Record<Mode, { name: string; blurb: string; icon: string }> = {
  'rule-rush': { name: 'Rule Rush', blurb: 'One tick. Find q★. Fast warm-up.', icon: '⚡' },
  'tick-chain': { name: 'Tick Chain', blurb: '4–6 ticks in a row. Each answer feeds the next.', icon: '🔗' },
  waveform: { name: 'Waveform', blurb: 'Exam format. Read the timing diagram edge by edge.', icon: '〰️' },
  'clear-boss': { name: 'Clear Boss', blurb: 'Waveform plus a CLR′ or PRE′ pulse. Spot the override.', icon: '👑' },
};

export const DIFF_INFO: Record<Difficulty, { name: string; blurb: string }> = {
  easy: { name: 'Easy', blurb: '4 edges / ticks' },
  medium: { name: 'Medium', blurb: '6 edges / 5–6 ticks' },
  trap: { name: 'Trap', blurb: 'Held T=1 or JK=11 across edges' },
};
