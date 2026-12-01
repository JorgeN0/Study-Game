import { UNITS_PER_PERIOD, forcedValue, inputSpan, nextState, type AsyncPulse, type Bit, type FFType, type Inputs } from './solve';

/**
 * An independent waveform simulator: walks time in half-unit steps, derives the
 * clock level, detects 1→0 transitions, samples the inputs just before each one,
 * and applies active-low async levels. It shares only nextState with the solver.
 */
export function simulate(type: FFType, q0: Bit, inputs: Inputs[], pulse?: AsyncPulse): Bit[] {
  const n = inputs.length;
  const total = n * UNITS_PER_PERIOD;
  const clk = (t: number): Bit => (t % UNITS_PER_PERIOD < UNITS_PER_PERIOD / 2 ? 1 : 0);
  const inputAt = (t: number): Inputs => {
    for (let k = 1; k <= n; k++) {
      const [s, e] = inputSpan(k, n);
      if (t >= s && t < e) return inputs[k - 1] as Inputs;
    }
    throw new Error(`no input at ${t}`);
  };
  const asyncLow = (t: number) => !!pulse && t >= pulse.start && t < pulse.end;

  const afterEdges: Bit[] = [];
  let q = q0;
  const dt = 0.5;
  for (let t = dt; t < total; t += dt) {
    const falling = clk(t - dt) === 1 && clk(t) === 0;
    if (asyncLow(t) && pulse) {
      q = forcedValue(pulse.signal);
    } else if (falling) {
      q = nextState(type, q, inputAt(t - dt));
    }
    if (falling) afterEdges.push(q);
  }
  return afterEdges;
}

