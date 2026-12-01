/** Saved progress and the pure updates applied to it. */

export type Progress = {
  version: 1;
  totalXp: number;
  bestStreak: number;
  stepsCorrect: number;
  stepsTotal: number;
  /** Correct "Edge k" steps in Waveform or Clear Boss. */
  waveformEdgesCorrect: number;
  /** Clear Boss problems finished with every step right. */
  bossPerfect: number;
  blocksCompleted: number;
  /** Completed blocks per local day, "YYYY-MM-DD" → count. Only recent days kept. */
  blocksByDay: Record<string, number>;
  /** Achievement id → unlock time (ms). */
  achievements: Record<string, number>;
};

export const emptyProgress = (): Progress => ({
  version: 1,
  totalXp: 0,
  bestStreak: 0,
  stepsCorrect: 0,
  stepsTotal: 0,
  waveformEdgesCorrect: 0,
  bossPerfect: 0,
  blocksCompleted: 0,
  blocksByDay: {},
  achievements: {},
});

/** Accepts anything from storage; returns a valid Progress. */
export function sanitizeProgress(raw: unknown): Progress {
  const base = emptyProgress();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  const num = (k: keyof Progress) => {
    const v = r[k];
    return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : (base[k] as number);
  };
  const rec = (k: 'blocksByDay' | 'achievements') => {
    const v = r[k];
    if (!v || typeof v !== 'object') return {};
    const out: Record<string, number> = {};
    for (const [key, val] of Object.entries(v as Record<string, unknown>))
      if (typeof val === 'number' && Number.isFinite(val)) out[key] = val;
    return out;
  };
  return {
    version: 1,
    totalXp: num('totalXp'),
    bestStreak: num('bestStreak'),
    stepsCorrect: num('stepsCorrect'),
    stepsTotal: num('stepsTotal'),
    waveformEdgesCorrect: num('waveformEdgesCorrect'),
    bossPerfect: num('bossPerfect'),
    blocksCompleted: num('blocksCompleted'),
    blocksByDay: rec('blocksByDay'),
    achievements: rec('achievements'),
  };
}

export function dayKey(now: number): string {
  const d = new Date(now);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export type StepRecord = { correct: boolean; gained: number; streak: number; waveEdge: boolean };

export function recordStep(p: Progress, s: StepRecord): Progress {
  return {
    ...p,
    totalXp: p.totalXp + s.gained,
    bestStreak: Math.max(p.bestStreak, s.streak),
    stepsTotal: p.stepsTotal + 1,
    stepsCorrect: p.stepsCorrect + (s.correct ? 1 : 0),
    waveformEdgesCorrect: p.waveformEdgesCorrect + (s.correct && s.waveEdge ? 1 : 0),
  };
}

export function recordBossPerfect(p: Progress): Progress {
  return { ...p, bossPerfect: p.bossPerfect + 1 };
}

export function recordBlockCompleted(p: Progress, now: number): Progress {
  const today = dayKey(now);
  // keep a week of history
  const keep = Object.keys(p.blocksByDay).sort().slice(-6);
  const byDay: Record<string, number> = {};
  for (const k of keep) byDay[k] = p.blocksByDay[k]!;
  byDay[today] = (byDay[today] ?? 0) + 1;
  return { ...p, blocksCompleted: p.blocksCompleted + 1, blocksByDay: byDay };
}
