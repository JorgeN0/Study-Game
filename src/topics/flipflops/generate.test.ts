/**
 * Property tests: for many random seeds, every generated problem's answers must
 * match an independent re-derivation from the problem's own render data.
 * Rule Rush / Tick Chain are re-derived with the characteristic equations;
 * Waveform / Clear Boss with the time-stepped simulator.
 */
import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng';
import type { Difficulty, Problem } from '../types';
import {
  genClearBoss,
  genRuleRush,
  genTickChain,
  genWaveform,
  generate,
  type Mode,
  type RuleRushRender,
  type TickChainRender,
  type WaveformRender,
} from './generate';
import {
  FF_TYPES,
  UNITS_PER_PERIOD,
  characteristic,
  edgeTime,
  forcedValue,
  inputValue,
  type Bit,
  type FFType,
  type Inputs,
} from './solve';
import { simulate } from './simulate.testutil';

const SEEDS = 400;
const DIFFS: Difficulty[] = ['easy', 'medium', 'trap'];
const MODES: Mode[] = ['rule-rush', 'tick-chain', 'waveform', 'clear-boss'];

function seeds(salt: number): number[] {
  const rng = createRng(salt);
  return Array.from({ length: SEEDS }, () => rng.int(0, 0xffffffff));
}

function isSR11(type: FFType, i: Inputs): boolean {
  return type === 'SR' && inputValue(i, 'S') === 1 && inputValue(i, 'R') === 1;
}

function commonChecks(p: Problem) {
  expect(p.steps.length).toBeGreaterThan(0);
  for (const s of p.steps) {
    expect(s.choices).toContain(s.answer);
    expect(s.explain.length).toBeGreaterThan(10);
    expect(s.explain.length).toBeLessThan(170);
  }
}

describe('all modes', () => {
  it('are deterministic: same seed, same problem', () => {
    for (const mode of MODES)
      for (const d of DIFFS)
        for (const seed of seeds(1).slice(0, 50)) {
          expect(generate(mode, seed, d)).toEqual(generate(mode, seed, d));
        }
  });

  it('respect the chosen flip-flop types', () => {
    for (const mode of MODES)
      for (const t of FF_TYPES)
        for (const seed of seeds(2).slice(0, 50)) {
          const p = generate(mode, seed, 'trap', { types: [t] });
          expect((p.render as { type: FFType }).type).toBe(t);
        }
  });
});

describe('Rule Rush', () => {
  it('answers match the characteristic equation', () => {
    for (const d of DIFFS)
      for (const seed of seeds(10)) {
        const p = genRuleRush(seed, d);
        const { type, q, inputs } = p.render as RuleRushRender;
        commonChecks(p);
        expect(isSR11(type, inputs)).toBe(false);
        expect(p.steps).toHaveLength(1);
        expect(p.steps[0]!.answer).toBe(String(characteristic(type, q, inputs)));
      }
  });
});

describe('Tick Chain', () => {
  it('answers chain correctly via the characteristic equation', () => {
    for (const d of DIFFS)
      for (const seed of seeds(20)) {
        const p = genTickChain(seed, d);
        const { type, q0, rows } = p.render as TickChainRender;
        commonChecks(p);
        expect(rows.length).toBeGreaterThanOrEqual(4);
        expect(rows.length).toBeLessThanOrEqual(6);
        expect(p.steps).toHaveLength(rows.length);
        let q: Bit = q0;
        rows.forEach((r, i) => {
          expect(isSR11(type, r)).toBe(false);
          q = characteristic(type, q, r);
          expect(p.steps[i]!.answer).toBe(String(q));
        });
      }
  });
});

function hasHeldRun(type: FFType, rows: Inputs[], run: number): boolean {
  const held = (i: Inputs) =>
    type === 'T' ? inputValue(i, 'T') === 1 : inputValue(i, 'J') === 1 && inputValue(i, 'K') === 1;
  let best = 0;
  let cur = 0;
  for (const r of rows) {
    cur = held(r) ? cur + 1 : 0;
    best = Math.max(best, cur);
  }
  return best >= run;
}

describe('Waveform', () => {
  it('answers match the independent simulator', () => {
    for (const d of DIFFS)
      for (const seed of seeds(30)) {
        const p = genWaveform(seed, d);
        const r = p.render as WaveformRender;
        commonChecks(p);
        expect(r.inputs.length).toBe(d === 'easy' ? 4 : 6);
        expect(r.inputs.some((i) => isSR11(r.type, i))).toBe(false);
        expect(p.steps.map((s) => s.answer)).toEqual(simulate(r.type, r.q0, r.inputs).map(String));
        expect(p.steps.map((s) => s.label)).toEqual(r.inputs.map((_, i) => `Edge ${i + 1}`));
      }
  });

  it('trap difficulty holds T=1 or JK=11 across several edges', () => {
    for (const seed of seeds(31)) {
      const r = genWaveform(seed, 'trap').render as WaveformRender;
      expect(['T', 'JK']).toContain(r.type);
      expect(hasHeldRun(r.type, r.inputs, 3)).toBe(true);
    }
  });
});

describe('Clear Boss', () => {
  it('answers match the independent simulator, and overrides are named', () => {
    let covering = 0;
    let between = 0;
    for (const d of DIFFS)
      for (const seed of seeds(40)) {
        const p = genClearBoss(seed, d);
        const r = p.render as WaveformRender;
        const pulse = r.pulse!;
        const n = r.inputs.length;
        commonChecks(p);

        // pulse sanity: odd times (never on an edge or input change), inside the diagram
        expect(pulse.start % 2).toBe(1);
        expect(pulse.end % 2).toBe(1);
        expect(pulse.start).toBeLessThan(pulse.end);
        expect(pulse.end).toBeLessThan(n * UNITS_PER_PERIOD);
        // at least one clocked edge after the pulse
        expect(edgeTime(n)).toBeGreaterThan(pulse.end);

        const edgeSteps = p.steps.filter((s) => s.label.startsWith('Edge'));
        expect(edgeSteps.map((s) => s.answer)).toEqual(simulate(r.type, r.q0, r.inputs, pulse).map(String));

        const sig = pulse.signal === 'CLR' ? 'CLR′' : 'PRE′';
        const asyncSteps = p.steps.filter((s) => !s.label.startsWith('Edge'));
        expect(asyncSteps).toHaveLength(1);
        expect(asyncSteps[0]!.answer).toBe(String(forcedValue(pulse.signal)));

        let covered = 0;
        for (let k = 1; k <= n; k++) {
          const t = edgeTime(k);
          if (t >= pulse.start && t < pulse.end) {
            covered++;
            const step = p.steps.find((s) => s.label === `Edge ${k}`)!;
            expect(step.explain).toContain(`${sig} was 0 at edge ${k}, so Q is forced to ${forcedValue(pulse.signal)}`);
          }
        }
        if (covered > 0) covering++;
        else between++;
      }
    // both placements must actually occur
    expect(covering).toBeGreaterThan(100);
    expect(between).toBeGreaterThan(100);
  });

  it('steps are in time order', () => {
    for (const seed of seeds(41)) {
      const r = genClearBoss(seed, 'medium').render as WaveformRender;
      const times = r.stepEvents.map((e) => e.t);
      expect([...times].sort((a, b) => a - b)).toEqual(times);
    }
  });
});

describe('explanation tone', () => {
  it('matches the book examples', () => {
    // JK J=1 K=1 from q=1
    const jk = { J: 1, K: 1 } as Inputs;
    expect(characteristic('JK', 1, jk)).toBe(0);
    const p = Array.from({ length: 2000 }, (_, s) => genRuleRush(s, 'trap', { types: ['JK'] })).find(
      (x) => x.render.q === 1 && inputValue(x.render.inputs, 'J') === 1 && inputValue(x.render.inputs, 'K') === 1,
    )!;
    expect(p.steps[0]!.explain).toBe('JK with J=1, K=1 toggles: q was 1, so q★ = 0.');

    const t = Array.from({ length: 2000 }, (_, s) => genRuleRush(s, 'easy', { types: ['T'] })).find(
      (x) => x.render.q === 1 && inputValue(x.render.inputs, 'T') === 0,
    )!;
    expect(t.steps[0]!.explain).toBe('T=0 means keep: q stays 1. (T is an instruction, not a value.)');
  });
});
