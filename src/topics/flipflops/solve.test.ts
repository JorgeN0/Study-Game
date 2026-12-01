import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng';
import {
  FF_TYPES,
  UNITS_PER_PERIOD,
  action,
  allInputs,
  characteristic,
  edgeTime,
  inputSpan,
  nextState,
  solveWaveform,
  type AsyncPulse,
  type Bit,
  type FFType,
  type Inputs,
} from './solve';
import { simulate } from './simulate.testutil';

const BITS: Bit[] = [0, 1];

describe('behavior table vs characteristic equation', () => {
  for (const type of FF_TYPES) {
    it(`${type}: agree for every q and input combination`, () => {
      for (const q of BITS) {
        for (const inputs of allInputs(type)) {
          expect(nextState(type, q, inputs), `${type} q=${q} ${JSON.stringify(inputs)}`).toBe(
            characteristic(type, q, inputs),
          );
        }
      }
    });
  }

  it('covers every legal combination (SR excludes 11)', () => {
    expect(allInputs('D')).toHaveLength(2);
    expect(allInputs('T')).toHaveLength(2);
    expect(allInputs('SR')).toHaveLength(3);
    expect(allInputs('JK')).toHaveLength(4);
  });

  it('SR = 11 is rejected', () => {
    expect(() => nextState('SR', 0, { S: 1, R: 1 })).toThrow();
  });
});

describe('book behavior, spot checks', () => {
  it('D copies D', () => {
    expect(nextState('D', 0, { D: 1 })).toBe(1);
    expect(nextState('D', 1, { D: 0 })).toBe(0);
  });
  it('T: 0 keeps, 1 toggles', () => {
    expect(nextState('T', 0, { T: 0 })).toBe(0);
    expect(nextState('T', 1, { T: 0 })).toBe(1);
    expect(nextState('T', 0, { T: 1 })).toBe(1);
    expect(nextState('T', 1, { T: 1 })).toBe(0);
  });
  it('SR: 10 set, 01 reset, 00 keep', () => {
    expect(action('SR', { S: 1, R: 0 })).toBe('set');
    expect(action('SR', { S: 0, R: 1 })).toBe('reset');
    expect(action('SR', { S: 0, R: 0 })).toBe('keep');
  });
  it('JK: 10 set, 01 reset, 00 keep, 11 toggle', () => {
    expect(action('JK', { J: 1, K: 0 })).toBe('set');
    expect(action('JK', { J: 0, K: 1 })).toBe('reset');
    expect(action('JK', { J: 0, K: 0 })).toBe('keep');
    expect(action('JK', { J: 1, K: 1 })).toBe('toggle');
    expect(nextState('JK', 1, { J: 1, K: 1 })).toBe(0);
  });
});

describe('timing model', () => {
  it('trailing edges sit at the high-to-low transition', () => {
    expect(edgeTime(1)).toBe(4);
    expect(edgeTime(2)).toBe(12);
  });
  it('input spans tile the diagram and change a quarter period after each edge', () => {
    const n = 6;
    let prevEnd = 0;
    for (let k = 1; k <= n; k++) {
      const [s, e] = inputSpan(k, n);
      expect(s).toBe(prevEnd);
      expect(s < edgeTime(k) && edgeTime(k) < e).toBe(true);
      if (k > 1) expect(s - edgeTime(k - 1)).toBe(UNITS_PER_PERIOD / 4);
      prevEnd = e;
    }
    expect(prevEnd).toBe(n * UNITS_PER_PERIOD);
  });
});

function randomInputs(type: FFType, rng: ReturnType<typeof createRng>, n: number): Inputs[] {
  const all = allInputs(type);
  return Array.from({ length: n }, () => rng.pick(all));
}

describe('solveWaveform vs independent simulator', () => {
  it('agrees with no async input (2000 random cases)', () => {
    const rng = createRng(12345);
    for (let i = 0; i < 2000; i++) {
      const type = rng.pick(FF_TYPES);
      const n = rng.pick([4, 6]);
      const inputs = randomInputs(type, rng, n);
      const q0 = rng.bit();
      const sol = solveWaveform(type, q0, inputs);
      const edges = sol.events.filter((e) => e.kind === 'edge').map((e) => e.q);
      expect(edges).toEqual(simulate(type, q0, inputs));
    }
  });

  it('agrees with a CLR′ or PRE′ pulse anywhere (2000 random cases)', () => {
    const rng = createRng(999);
    for (let i = 0; i < 2000; i++) {
      const type = rng.pick(FF_TYPES);
      const n = rng.pick([4, 6]);
      const inputs = randomInputs(type, rng, n);
      const q0 = rng.bit();
      // odd times never coincide with an edge or an input change
      const start = 2 * rng.int(0, n * 4 - 2) + 1;
      const end = Math.min(start + 2 * rng.int(1, 6), n * UNITS_PER_PERIOD - 1);
      const pulse: AsyncPulse = { signal: rng.pick(['CLR', 'PRE'] as const), start, end };
      const sol = solveWaveform(type, q0, inputs, pulse);
      const edges = sol.events.filter((e) => e.kind === 'edge').map((e) => e.q);
      expect(edges, JSON.stringify({ type, q0, inputs, pulse })).toEqual(simulate(type, q0, inputs, pulse));
    }
  });

  it('a pulse covering edge 2 forces Q and the next edge uses the held value', () => {
    // JK toggle everywhere, Q starts 0. CLR′ low over edge 2 only.
    const inputs: Inputs[] = Array.from({ length: 4 }, () => ({ J: 1, K: 1 }) as Inputs);
    const sol = solveWaveform('JK', 0, inputs, { signal: 'CLR', start: 9, end: 15 });
    const edges = sol.events.filter((e) => e.kind === 'edge');
    expect(edges.map((e) => e.q)).toEqual([1, 0, 1, 0]);
    expect(edges[1]).toMatchObject({ forcedBy: 'CLR' });
    expect(edges[2]).toMatchObject({ afterPulse: 'CLR' });
  });
});
