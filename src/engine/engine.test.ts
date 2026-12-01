import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkAchievements } from './achievements';
import { BLOCK_MS, LONG_BREAK_MS, MINUTE, RANKS, SHORT_BREAK_MS } from './config';
import { dayKey, emptyProgress, recordBlockCompleted, recordStep, sanitizeProgress } from './progress';
import { multiplier, rankFor, scoreStep } from './scoring';
import { load, save } from './storage';
import {
  endBlock,
  endBreak,
  expired,
  formatMs,
  idle,
  isPaused,
  pause,
  remainingMs,
  resume,
  sanitizeTimer,
  startBlock,
  startBreak,
} from './timer';

describe('scoring', () => {
  it('multiplier = 1 + floor(streak/5), capped at 4', () => {
    expect([0, 4, 5, 9, 10, 14, 15, 19, 20, 100].map(multiplier)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 4, 4]);
  });

  it('correct steps earn 10 × multiplier; wrong resets streak and earns 0', () => {
    let streak = 0;
    const gains: number[] = [];
    for (let i = 0; i < 12; i++) {
      const r = scoreStep(streak, true);
      streak = r.streak;
      gains.push(r.gained);
    }
    expect(gains).toEqual([10, 10, 10, 10, 20, 20, 20, 20, 20, 30, 30, 30]);
    const wrong = scoreStep(streak, false);
    expect(wrong).toEqual({ streak: 0, gained: 0, multiplier: 1, milestone: false });
  });

  it('flags every 5-streak milestone', () => {
    let s = 0;
    const hits: number[] = [];
    for (let i = 1; i <= 20; i++) {
      const r = scoreStep(s, true);
      s = r.streak;
      if (r.milestone) hits.push(i);
    }
    expect(hits).toEqual([5, 10, 15, 20]);
  });
});

describe('ranks', () => {
  it('go Latch → Flip-Flop → Clocked → Edge-Triggered → Sequential Pro', () => {
    expect(RANKS.map((r) => r.name)).toEqual(['Latch', 'Flip-Flop', 'Clocked', 'Edge-Triggered', 'Sequential Pro']);
    expect(rankFor(0).name).toBe('Latch');
    expect(rankFor(RANKS[1].xp - 1).name).toBe('Latch');
    expect(rankFor(RANKS[1].xp).name).toBe('Flip-Flop');
    expect(rankFor(10 ** 9)).toMatchObject({ name: 'Sequential Pro', progress: 1, next: undefined });
    expect(rankFor(RANKS[1].xp / 2).progress).toBeCloseTo(0.5);
  });
});

describe('progress + achievements', () => {
  const now = new Date(2026, 10, 30, 14, 0).getTime();

  it('wrong steps never remove XP', () => {
    let p = emptyProgress();
    p = recordStep(p, { correct: true, gained: 10, streak: 1, waveEdge: false });
    p = recordStep(p, { correct: false, gained: 0, streak: 0, waveEdge: false });
    expect(p.totalXp).toBe(10);
    expect(p.stepsTotal).toBe(2);
    expect(p.stepsCorrect).toBe(1);
  });

  it('unlocks streak, waveform, boss and 3-blocks achievements once', () => {
    let p = emptyProgress();
    p = { ...p, bestStreak: 10, waveformEdgesCorrect: 20, bossPerfect: 1 };
    for (let i = 0; i < 3; i++) p = recordBlockCompleted(p, now);
    const first = checkAchievements(p, now);
    expect(first.unlocked.map((a) => a.id).sort()).toEqual(
      ['bossPerfect', 'streak10', 'streak5', 'threeBlocks', 'waveform20'].sort(),
    );
    expect(checkAchievements(first.progress, now).unlocked).toEqual([]);
  });

  it('3 blocks must be on the same day', () => {
    let p = emptyProgress();
    p = recordBlockCompleted(p, now - 24 * 60 * MINUTE);
    p = recordBlockCompleted(p, now);
    p = recordBlockCompleted(p, now);
    expect(checkAchievements(p, now).unlocked.map((a) => a.id)).not.toContain('threeBlocks');
    expect(p.blocksByDay[dayKey(now)]).toBe(2);
  });

  it('sanitizes garbage from storage', () => {
    expect(sanitizeProgress('nope')).toEqual(emptyProgress());
    const s = sanitizeProgress({ totalXp: -5, bestStreak: 'x', stepsCorrect: 7, achievements: { a: 1, b: 'x' } });
    expect(s.totalXp).toBe(0);
    expect(s.bestStreak).toBe(0);
    expect(s.stepsCorrect).toBe(7);
    expect(s.achievements).toEqual({ a: 1 });
  });
});

describe('block timer', () => {
  const t0 = 1_000_000;

  it('counts down 20:00 and expires', () => {
    const s = startBlock(t0);
    expect(s.phase === 'block' && remainingMs(s.cd, t0)).toBe(BLOCK_MS);
    expect(expired(s, t0 + BLOCK_MS - 1)).toBe(false);
    expect(expired(s, t0 + BLOCK_MS)).toBe(true);
  });

  it('pause freezes the remaining time', () => {
    let s = startBlock(t0);
    s = pause(s, t0 + MINUTE);
    expect(isPaused(s)).toBe(true);
    expect(s.phase === 'block' && remainingMs(s.cd, t0 + 10 * MINUTE)).toBe(BLOCK_MS - MINUTE);
    s = resume(s, t0 + 10 * MINUTE);
    expect(s.phase === 'block' && remainingMs(s.cd, t0 + 11 * MINUTE)).toBe(BLOCK_MS - 2 * MINUTE);
  });

  it('5:00 break normally, 15:00 after every 3rd completed block', () => {
    const run = (completedBefore: number) => {
      let s = endBlock(startBlock(t0), true, completedBefore);
      s = startBreak(s, t0);
      return s.phase === 'break' ? s.cd.durationMs : -1;
    };
    expect(run(0)).toBe(SHORT_BREAK_MS);
    expect(run(1)).toBe(SHORT_BREAK_MS);
    expect(run(2)).toBe(LONG_BREAK_MS);
    expect(run(5)).toBe(LONG_BREAK_MS);
  });

  it('a skipped block does not trigger the long break', () => {
    const s = endBlock(startBlock(t0), false, 2);
    expect(s).toEqual({ phase: 'summary', completed: false, longBreak: false });
  });

  it('break ends back at idle', () => {
    const s = startBreak(endBlock(startBlock(t0), true, 0), t0);
    expect(endBreak(s)).toEqual(idle);
  });

  it('survives a storage round-trip and rejects garbage', () => {
    const s = pause(startBlock(t0), t0 + 5000);
    expect(sanitizeTimer(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(sanitizeTimer({ phase: 'block', cd: { durationMs: 'x' } })).toEqual(idle);
    expect(sanitizeTimer(null)).toEqual(idle);
  });

  it('formats m:ss', () => {
    expect(formatMs(BLOCK_MS)).toBe('20:00');
    expect(formatMs(61_000)).toBe('1:01');
    expect(formatMs(500)).toBe('0:01');
    expect(formatMs(0)).toBe('0:00');
  });
});

describe('storage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('works with no localStorage at all', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(save('x', { a: 1 })).toBe(false);
    expect(load('x', sanitizeProgress)).toEqual(emptyProgress());
  });

  it('survives a throwing localStorage', () => {
    const boom = () => {
      throw new Error('denied');
    };
    vi.stubGlobal('localStorage', { getItem: boom, setItem: boom, removeItem: boom });
    expect(save('x', 1)).toBe(false);
    expect(load('x', sanitizeProgress)).toEqual(emptyProgress());
  });

  it('round-trips through a working localStorage', () => {
    const mem = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    });
    const p = { ...emptyProgress(), totalXp: 42 };
    expect(save('progress', p)).toBe(true);
    expect(load('progress', sanitizeProgress)).toEqual(p);
  });
});
