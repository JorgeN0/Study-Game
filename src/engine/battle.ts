/**
 * Fights: pure, seeded. A correct step hits the enemy for 10 × multiplier.
 * A wrong step is blocked (no damage). Only in Hard mode does a wrong step
 * cost a heart, and running out of hearts loses the fight.
 */
import { createRng } from '../lib/rng';

export const FIGHTS_PER_LEVEL = 3; // two minions, then a boss
export const HEARTS = 5;
export const DAMAGE_PER_STEP = 10;

export type EnemyKind = 'minion' | 'boss';

export type MonsterLook = {
  shape: number; // 0..3 body outline
  hue: number; // 0..359
  eyes: 1 | 2 | 3;
  horns: boolean;
  teeth: boolean;
  spikes: boolean;
  arms: boolean;
  crown: boolean;
};

export type Enemy = { name: string; kind: EnemyKind; maxHp: number; look: MonsterLook; taunt: string };

export const fightKind = (fight: number): EnemyKind => (fight === FIGHTS_PER_LEVEL - 1 ? 'boss' : 'minion');

const ADJ = ['Rogue', 'Static', 'Noisy', 'Stray', 'Floating', 'Corrupt', 'Unstable', 'Hollow', 'Feral', 'Spiking', 'Drifting', 'Metastable'];
const CREATURE = ['Phantom', 'Daemon', 'Glitch', 'Wraith', 'Specter', 'Echo', 'Fault', 'Gremlin', 'Revenant', 'Shade'];
const BOSS = ['Overlord of', 'Titan of', 'Keeper of', 'Lord of', 'Warden of'];
const TAUNTS = [
  'Bet you skipped this slide.',
  'I only fear people who did the reading.',
  'Prove you were awake for this part!',
  'My shield is made of forgotten facts.',
  'Answer fast? Nah. Answer right.',
  'Let’s see what you remember.',
];

function titleCase(s: string): string {
  return s.replace(/(^|[\s-])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
}

/** A random enemy, themed by a term from the level. */
export function makeEnemy(seed: number, level: number, kind: EnemyKind, levelTerms: readonly string[]): Enemy {
  const rng = createRng(seed);
  const short = levelTerms.filter((t) => t.length <= 16 && t.split(/\s+/).length <= 2);
  const theme = short.length ? titleCase(rng.pick(short)) : 'Mystery';
  const L = Math.min(level, 6);
  const name =
    kind === 'boss' ? `${rng.pick(CREATURE)} ${rng.pick(BOSS)} ${theme}` : `${rng.pick(ADJ)} ${theme} ${rng.pick(CREATURE)}`;
  return {
    name,
    kind,
    maxHp: kind === 'boss' ? 140 + 15 * L : 60 + 10 * L,
    taunt: rng.pick(TAUNTS),
    look: {
      shape: rng.int(0, 3),
      hue: rng.int(0, 359),
      eyes: rng.pick([1, 2, 2, 3] as const),
      horns: kind === 'boss' || rng.chance(0.4),
      teeth: rng.chance(0.5),
      spikes: rng.chance(0.35),
      arms: rng.chance(0.6),
      crown: kind === 'boss',
    },
  };
}

export type FightState = {
  enemyHp: number;
  maxHp: number;
  /** null when Hard mode is off (can't lose). */
  hearts: number | null;
  steps: number;
  correct: number;
  xp: number;
  result: 'won' | 'lost' | null;
};

export function newFight(enemy: Enemy, hard: boolean): FightState {
  return { enemyHp: enemy.maxHp, maxHp: enemy.maxHp, hearts: hard ? HEARTS : null, steps: 0, correct: 0, xp: 0, result: null };
}

export type StepOutcome = { state: FightState; damage: number; heartLost: boolean };

export function fightStep(s: FightState, correct: boolean, multiplier: number, xpGained: number): StepOutcome {
  if (s.result) return { state: s, damage: 0, heartLost: false };
  const base = { ...s, steps: s.steps + 1, xp: s.xp + xpGained };
  if (correct) {
    const damage = DAMAGE_PER_STEP * multiplier;
    const enemyHp = Math.max(0, s.enemyHp - damage);
    return { state: { ...base, correct: s.correct + 1, enemyHp, result: enemyHp === 0 ? 'won' : null }, damage, heartLost: false };
  }
  if (s.hearts === null) return { state: base, damage: 0, heartLost: false };
  const hearts = Math.max(0, s.hearts - 1);
  return { state: { ...base, hearts, result: hearts === 0 ? 'lost' : null }, damage: 0, heartLost: true };
}

/** 3 stars at 90%+ accuracy, 2 at 70%+, else 1. */
export function stars(s: FightState): number {
  const acc = s.steps ? s.correct / s.steps : 0;
  return acc >= 0.9 ? 3 : acc >= 0.7 ? 2 : 1;
}

/* ---------------- Course progress ---------------- */

export type LevelProgress = { cleared: number; stars: number[] };
export type CourseProgress = { levels: Record<number, LevelProgress>; flagged: number[]; hard: boolean };

export const emptyCourseProgress = (): CourseProgress => ({ levels: {}, flagged: [], hard: false });

export function sanitizeCourseProgress(raw: unknown): CourseProgress {
  const e = emptyCourseProgress();
  if (!raw || typeof raw !== 'object') return e;
  const r = raw as Record<string, unknown>;
  const levels: Record<number, LevelProgress> = {};
  if (r.levels && typeof r.levels === 'object') {
    for (const [k, v] of Object.entries(r.levels as Record<string, unknown>)) {
      const i = Number(k);
      if (!Number.isInteger(i) || i < 0 || !v || typeof v !== 'object') continue;
      const lv = v as Record<string, unknown>;
      const cleared = typeof lv.cleared === 'number' ? Math.max(0, Math.min(FIGHTS_PER_LEVEL, Math.floor(lv.cleared))) : 0;
      const st = Array.isArray(lv.stars) ? lv.stars.filter((x): x is number => typeof x === 'number').map((x) => Math.max(0, Math.min(3, x))) : [];
      levels[i] = { cleared, stars: st.slice(0, FIGHTS_PER_LEVEL) };
    }
  }
  const flagged = Array.isArray(r.flagged) ? r.flagged.filter((x): x is number => Number.isInteger(x)) : [];
  return { levels, flagged, hard: r.hard === true };
}

export function levelUnlocked(p: CourseProgress, level: number): boolean {
  return level === 0 || (p.levels[level - 1]?.cleared ?? 0) >= FIGHTS_PER_LEVEL;
}

/** The fight to play next in a level (replays the boss once everything is cleared). */
export function nextFight(p: CourseProgress, level: number): number {
  return Math.min(p.levels[level]?.cleared ?? 0, FIGHTS_PER_LEVEL - 1);
}

export function recordWin(p: CourseProgress, level: number, fight: number, earned: number): CourseProgress {
  const cur = p.levels[level] ?? { cleared: 0, stars: [] };
  const st = [...cur.stars];
  st[fight] = Math.max(st[fight] ?? 0, earned);
  for (let i = 0; i < FIGHTS_PER_LEVEL; i++) st[i] = st[i] ?? 0;
  return { ...p, levels: { ...p.levels, [level]: { cleared: Math.max(cur.cleared, fight + 1), stars: st } } };
}

export function totalStars(p: CourseProgress): number {
  return Object.values(p.levels).reduce((a, l) => a + l.stars.reduce((x, y) => x + y, 0), 0);
}
