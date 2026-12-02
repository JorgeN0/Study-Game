import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng';
import { characteristic, FF_TYPES, INPUT_NAMES, nextState, type Bit, type FFType, type Inputs } from '../flipflops/solve';
import type { Difficulty } from '../types';
import { excitation } from './excite';
import {
  genAnalysis,
  genDesignMaps,
  genStateTrace,
  generateSeq,
  SEQ_MODES,
  type AnalysisRender,
  type DesignMapsRender,
  type StateTraceRender,
} from './generate';
import { allEnvs, evalSop, randomSop, showSop } from './logic';

const DIFFS: Difficulty[] = ['easy', 'medium', 'trap'];
const seeds = (() => {
  const r = createRng(2026);
  return Array.from({ length: 400 }, () => r.int(0, 0xffffffff));
})();

function toInputs(type: FFType, v: Record<string, Bit>): Inputs | null {
  if (type === 'SR' && v.S === 1 && v.R === 1) return null; // never legal
  if (type === 'D') return { D: v.D! };
  if (type === 'T') return { T: v.T! };
  if (type === 'SR') return { S: v.S!, R: v.R! };
  return { J: v.J!, K: v.K! };
}

/** Every concrete assignment of a row of cells, expanding X both ways. */
function concretize(cells: Record<string, string>): Record<string, Bit>[] {
  let out: Record<string, Bit>[] = [{}];
  for (const [k, c] of Object.entries(cells)) {
    const vals: Bit[] = c === 'X' ? [0, 1] : [Number(c) as Bit];
    out = out.flatMap((o) => vals.map((v) => ({ ...o, [k]: v })));
  }
  return out;
}

/** Independent parser for the book-notation strings the UI shows, e.g. "x B′ + A′". */
function evalText(text: string, env: Record<string, Bit>): Bit {
  if (text === '0') return 0;
  if (text === '1') return 1;
  return text.split(' + ').some((term) => {
    const lits = term.match(/[A-Za-z]′?/g) ?? [];
    expect(lits.join('')).toBe(term); // nothing unparsed
    return lits.every((l) => {
      const v = env[l[0]!];
      if (v === undefined) throw new Error(`unknown var ${l}`);
      return (l.endsWith('′') ? 1 - v : v) === 1;
    });
  })
    ? 1
    : 0;
}

describe('excitation tables', () => {
  it('every expansion of a row moves q to q★ (checked by table AND characteristic equation), and fixed cells are necessary', () => {
    for (const type of FF_TYPES) {
      for (const q of [0, 1] as Bit[]) {
        for (const qn of [0, 1] as Bit[]) {
          const cells = excitation(type, q, qn);
          expect(Object.keys(cells)).toEqual([...INPUT_NAMES[type]]);
          for (const v of concretize(cells)) {
            const inp = toInputs(type, v);
            if (!inp) continue;
            expect(nextState(type, q, inp), `${type} ${q}->${qn} ${JSON.stringify(v)}`).toBe(qn);
            expect(characteristic(type, q, inp)).toBe(qn);
          }
          // A non-X cell is required: flipping it (in any legal expansion) must break the move.
          for (const [k, c] of Object.entries(cells)) {
            if (c === 'X') continue;
            for (const v of concretize(cells)) {
              const flipped = { ...v, [k]: (1 - v[k]!) as Bit };
              const inp = toInputs(type, flipped);
              if (inp) expect(characteristic(type, q, inp)).not.toBe(qn);
            }
          }
        }
      }
    }
  });
});

describe('logic', () => {
  it('printed expressions evaluate the same as the internal form', () => {
    const rng = createRng(9);
    for (let i = 0; i < 300; i++) {
      const vars = rng.chance(0.5) ? ['A', 'B'] : ['A', 'B', 'x'];
      const e = randomSop(rng, vars, 2, 2);
      for (const env of allEnvs(vars)) expect(evalText(showSop(e), env)).toBe(evalSop(e, env));
    }
  });

  it('lists assignments in ascending binary order', () => {
    expect(allEnvs(['A', 'B']).map((e) => `${e.A}${e.B}`)).toEqual(['00', '01', '10', '11']);
  });
});

describe('state trace: answers match an independent walk of the state table', () => {
  it('for every seed and difficulty', () => {
    for (const d of DIFFS)
      for (const seed of seeds) {
        const p = genStateTrace(seed, d);
        const r = p.render as StateTraceRender;
        const m = r.machine;
        let s = r.start;
        let t = 0;
        p.steps.forEach((step, i) => {
          const cell = r.cells[i]!;
          expect(step.choices).toContain(step.answer);
          if (cell.row === 'z') {
            expect(cell.t).toBe(t);
            const x = t < r.xs.length ? r.xs[t]! : 0;
            if (m.kind === 'mealy') expect(t).toBeLessThan(r.xs.length); // Mealy z past the end is unknowable
            expect(step.answer).toBe(String(m.out[s]![x]));
          } else {
            s = m.next[s]![r.xs[t]!];
            t++;
            expect(cell.t).toBe(t);
            expect(step.answer).toBe(m.states[s]);
          }
          expect(step.explain.length).toBeLessThan(160);
        });
        expect(p.steps.length).toBe(2 * r.xs.length + (m.kind === 'moore' ? 1 : 0));
        if (m.kind === 'moore') for (const o of m.out) expect(o[0]).toBe(o[1]);
      }
  });
});

describe('design maps: filled inputs drive every row to its next state', () => {
  it('for every seed, difficulty and flip-flop type', () => {
    for (const d of DIFFS)
      for (const seed of seeds.slice(0, 200))
        for (const types of [FF_TYPES, ['JK'], ['SR'], ['T'], ['D']] as FFType[][]) {
          const p = genDesignMaps(seed, d, { types });
          const r = p.render as DesignMapsRender;
          // Gather the player's answers per row and flip-flop.
          const got = new Map<string, Record<string, string>>();
          p.steps.forEach((step, i) => {
            const c = r.cells[i]!;
            expect(step.choices).toContain(step.answer);
            const ff = c.signal.slice(-1);
            const input = c.signal.slice(0, -1);
            const key = `${c.row}:${ff}`;
            got.set(key, { ...(got.get(key) ?? {}), [input]: step.answer });
          });
          for (const f of r.ask) {
            expect(types).toContain(f.type);
            const i = f.name === 'A' ? 0 : 1;
            r.rows.forEach((row, ri) => {
              const cells = got.get(`${ri}:${f.name}`)!;
              expect(Object.keys(cells).sort()).toEqual([...INPUT_NAMES[f.type]].sort());
              let legal = 0;
              for (const v of concretize(cells)) {
                const inp = toInputs(f.type, v);
                if (!inp) continue;
                legal++;
                expect(characteristic(f.type, row.q[i]!, inp)).toBe(row.next[i]);
              }
              expect(legal).toBeGreaterThan(0);
            });
          }
          expect(r.rows.length).toBe(r.hasX ? 8 : 4);
        }
  });
});

describe('analysis: next states match the printed equations and characteristic equations', () => {
  it('for every seed, difficulty and type set', () => {
    for (const d of DIFFS)
      for (const seed of seeds.slice(0, 200))
        for (const types of [FF_TYPES, ['SR'], ['JK', 'T']] as FFType[][]) {
          const p = genAnalysis(seed, d, { types });
          const r = p.render as AnalysisRender;
          p.steps.forEach((step, i) => {
            const c = r.cells[i]!;
            const row = r.rows[c.row]!;
            const env: Record<string, Bit> = { A: row.q[0]!, B: row.q[1]! };
            if (r.hasX) env.x = row.x!;
            const f = r.ffs.find((g) => g.name === c.ff)!;
            expect(types).toContain(f.type);
            const vals: Record<string, Bit> = {};
            for (const e of f.eqs) vals[e.input] = evalText(e.text, env);
            const inp = toInputs(f.type, vals);
            expect(inp, `SR driven 11 at ${JSON.stringify(env)}`).not.toBeNull();
            expect(step.answer).toBe(String(characteristic(f.type, env[c.ff]!, inp!)));
          });
          expect(p.steps.length).toBe(r.rows.length * 2);
        }
  });
});

describe('determinism', () => {
  it('same seed, same problem; different seeds vary', () => {
    for (const mode of SEQ_MODES) {
      expect(generateSeq(mode, 42, 'medium')).toEqual(generateSeq(mode, 42, 'medium'));
      const ids = new Set(seeds.slice(0, 30).map((s) => JSON.stringify(generateSeq(mode, s, 'medium').steps.map((x) => x.answer))));
      expect(ids.size).toBeGreaterThan(20);
    }
  });
});
