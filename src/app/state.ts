import { FF_TYPES, type FFType } from '../topics/flipflops/solve';
import type { Difficulty } from '../topics/types';
import { ALL_MODES, type AnyMode } from './modes';

export { MODE_INFO } from './modes';

export type Theme = 'system' | 'light' | 'dark';

export type Settings = {
  muted: boolean;
  types: FFType[];
  difficulty: Difficulty;
  mode: AnyMode;
  theme: Theme;
};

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
    mode: ALL_MODES.includes(r.mode as AnyMode) ? (r.mode as AnyMode) : d.mode,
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

export const DIFF_INFO: Record<Difficulty, { name: string }> = {
  easy: { name: 'Easy' },
  medium: { name: 'Medium' },
  trap: { name: 'Trap' },
};
