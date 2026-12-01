import { describe, expect, it } from 'vitest';
import {
  FIGHTS_PER_LEVEL,
  HEARTS,
  emptyCourseProgress,
  fightKind,
  fightStep,
  levelUnlocked,
  makeEnemy,
  newFight,
  nextFight,
  recordWin,
  sanitizeCourseProgress,
  stars,
} from './battle';

const enemy = makeEnemy(1, 0, 'minion', ['cache line', 'dirty bit']);

describe('enemies', () => {
  it('are deterministic per seed and themed by level terms', () => {
    expect(makeEnemy(1, 0, 'minion', ['cache line'])).toEqual(makeEnemy(1, 0, 'minion', ['cache line']));
    expect(makeEnemy(9, 0, 'minion', ['cache line']).name).toContain('Cache Line');
    const boss = makeEnemy(2, 3, 'boss', ['dirty bit']);
    expect(boss.look.crown).toBe(true);
    expect(boss.maxHp).toBeGreaterThan(enemy.maxHp);
  });

  it('the last fight of a level is the boss', () => {
    expect([0, 1, 2].map(fightKind)).toEqual(['minion', 'minion', 'boss']);
    expect(FIGHTS_PER_LEVEL).toBe(3);
  });
});

describe('fights', () => {
  it('correct steps deal 10 × multiplier; the enemy is defeated at 0 HP', () => {
    let s = newFight(enemy, false);
    const r = fightStep(s, true, 3, 30);
    expect(r.damage).toBe(30);
    expect(r.state.enemyHp).toBe(enemy.maxHp - 30);
    s = r.state;
    while (!s.result) s = fightStep(s, true, 4, 40).state;
    expect(s.result).toBe('won');
    expect(s.enemyHp).toBe(0);
  });

  it('normal mode: wrong answers are blocked, and you can never lose', () => {
    let s = newFight(enemy, false);
    for (let i = 0; i < 50; i++) s = fightStep(s, false, 1, 0).state;
    expect(s.result).toBeNull();
    expect(s.enemyHp).toBe(enemy.maxHp);
    expect(s.hearts).toBeNull();
  });

  it('hard mode: each wrong answer costs a heart; 0 hearts loses', () => {
    let s = newFight(enemy, true);
    expect(s.hearts).toBe(HEARTS);
    for (let i = 0; i < HEARTS - 1; i++) {
      const r = fightStep(s, false, 1, 0);
      expect(r.heartLost).toBe(true);
      s = r.state;
    }
    expect(s.result).toBeNull();
    s = fightStep(s, false, 1, 0).state;
    expect(s.result).toBe('lost');
    expect(fightStep(s, true, 1, 10).state).toBe(s); // finished fights ignore input
  });

  it('stars by accuracy', () => {
    const at = (correct: number, steps: number) => stars({ ...newFight(enemy, false), correct, steps });
    expect(at(9, 10)).toBe(3);
    expect(at(7, 10)).toBe(2);
    expect(at(5, 10)).toBe(1);
  });
});

describe('course progress', () => {
  it('unlocks the next level after the boss, and keeps best stars', () => {
    let p = emptyCourseProgress();
    expect(levelUnlocked(p, 0)).toBe(true);
    expect(levelUnlocked(p, 1)).toBe(false);
    p = recordWin(p, 0, 0, 2);
    p = recordWin(p, 0, 1, 3);
    expect(nextFight(p, 0)).toBe(2);
    expect(levelUnlocked(p, 1)).toBe(false);
    p = recordWin(p, 0, 2, 1);
    expect(levelUnlocked(p, 1)).toBe(true);
    p = recordWin(p, 0, 0, 1); // replay with fewer stars keeps the best
    expect(p.levels[0]!.stars).toEqual([2, 3, 1]);
    expect(nextFight(p, 0)).toBe(2);
  });

  it('sanitizes garbage', () => {
    expect(sanitizeCourseProgress(null)).toEqual(emptyCourseProgress());
    const s = sanitizeCourseProgress({ levels: { 0: { cleared: 99, stars: [5, 'x', 2] }, x: {} }, flagged: [1, 'a'], hard: true });
    expect(s.levels[0]).toEqual({ cleared: 3, stars: [3, 2] });
    expect(s.flagged).toEqual([1]);
    expect(s.hard).toBe(true);
  });
});
