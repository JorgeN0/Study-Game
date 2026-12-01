/**
 * Reference solver for flip-flops (Marcovitz 6.2–6.3).
 * q = present state, q★ = next state. Trailing-edge triggered.
 *
 * Two independent implementations live here on purpose:
 *   - nextState():       the behavior table (keep / set / reset / toggle)
 *   - characteristic():  the characteristic equations
 * Tests check that they agree for every q and input combination.
 */

export type Bit = 0 | 1;
export type FFType = 'D' | 'T' | 'SR' | 'JK';
export const FF_TYPES: readonly FFType[] = ['D', 'T', 'SR', 'JK'];

export type Inputs =
  | { D: Bit }
  | { T: Bit }
  | { S: Bit; R: Bit }
  | { J: Bit; K: Bit };

/** Input signal names for each type, in display order. */
export const INPUT_NAMES: Record<FFType, readonly string[]> = {
  D: ['D'],
  T: ['T'],
  SR: ['S', 'R'],
  JK: ['J', 'K'],
};

export type Action = 'copy' | 'keep' | 'toggle' | 'set' | 'reset';

function get(inputs: Inputs, name: string): Bit {
  const v = (inputs as Record<string, Bit | undefined>)[name];
  if (v !== 0 && v !== 1) throw new Error(`missing input ${name}`);
  return v;
}

/** Which action the behavior table selects. Throws on SR = 11 (never generated). */
export function action(type: FFType, inputs: Inputs): Action {
  switch (type) {
    case 'D':
      return 'copy';
    case 'T':
      return get(inputs, 'T') === 1 ? 'toggle' : 'keep';
    case 'SR': {
      const s = get(inputs, 'S');
      const r = get(inputs, 'R');
      if (s === 1 && r === 1) throw new Error('SR = 11 is not allowed');
      if (s === 1) return 'set';
      if (r === 1) return 'reset';
      return 'keep';
    }
    case 'JK': {
      const j = get(inputs, 'J');
      const k = get(inputs, 'K');
      if (j === 1 && k === 1) return 'toggle';
      if (j === 1) return 'set';
      if (k === 1) return 'reset';
      return 'keep';
    }
  }
}

/** Behavior table: q★ from q and inputs. */
export function nextState(type: FFType, q: Bit, inputs: Inputs): Bit {
  switch (action(type, inputs)) {
    case 'copy':
      return get(inputs, 'D');
    case 'keep':
      return q;
    case 'toggle':
      return q === 1 ? 0 : 1;
    case 'set':
      return 1;
    case 'reset':
      return 0;
  }
}

/** Characteristic equations, written as boolean algebra. */
export function characteristic(type: FFType, q: Bit, inputs: Inputs): Bit {
  const b = (x: boolean): Bit => (x ? 1 : 0);
  const Q = q === 1;
  switch (type) {
    case 'D': // q★ = D
      return get(inputs, 'D');
    case 'T': // q★ = T ⊕ q
      return b((get(inputs, 'T') === 1) !== Q);
    case 'SR': {
      // q★ = S + R′q
      const S = get(inputs, 'S') === 1;
      const R = get(inputs, 'R') === 1;
      return b(S || (!R && Q));
    }
    case 'JK': {
      // q★ = Jq′ + K′q
      const J = get(inputs, 'J') === 1;
      const K = get(inputs, 'K') === 1;
      return b((J && !Q) || (!K && Q));
    }
  }
}

export const EQUATIONS: Record<FFType, string> = {
  D: 'q★ = D',
  T: 'q★ = T ⊕ q',
  SR: 'q★ = S + R′q',
  JK: 'q★ = Jq′ + K′q',
};

/** Every legal input combination for a type (SR = 11 excluded). */
export function allInputs(type: FFType): Inputs[] {
  switch (type) {
    case 'D':
      return [{ D: 0 }, { D: 1 }];
    case 'T':
      return [{ T: 0 }, { T: 1 }];
    case 'SR':
      return [
        { S: 0, R: 0 },
        { S: 0, R: 1 },
        { S: 1, R: 0 },
      ];
    case 'JK':
      return [
        { J: 0, K: 0 },
        { J: 0, K: 1 },
        { J: 1, K: 0 },
        { J: 1, K: 1 },
      ];
  }
}

export function inputValue(inputs: Inputs, name: string): Bit {
  return get(inputs, name);
}

/* ------------------------------------------------------------------ */
/* Waveform timing model                                               */
/* ------------------------------------------------------------------ */

/**
 * Time is measured in eighths of a clock period.
 * Period i (0-based) is high on [8i, 8i+4) and low on [8i+4, 8i+8),
 * so trailing edge k (1-based) is at t = 8(k-1) + 4.
 * Inputs change only mid-low-phase, at t = 8i + 6 (a quarter period after an edge).
 */
export const UNITS_PER_PERIOD = 8;

export function edgeTime(k: number): number {
  return UNITS_PER_PERIOD * (k - 1) + UNITS_PER_PERIOD / 2;
}

/** Time span during which the inputs for edge k (1-based) are applied. */
export function inputSpan(k: number, edges: number): [number, number] {
  const start = k === 1 ? 0 : edgeTime(k - 1) + 2;
  const end = k === edges ? UNITS_PER_PERIOD * edges : edgeTime(k) + 2;
  return [start, end];
}

export type AsyncSignal = 'CLR' | 'PRE';

/** An active-low pulse on CLR′ or PRE′, low on [start, end). */
export type AsyncPulse = { signal: AsyncSignal; start: number; end: number };

export function forcedValue(signal: AsyncSignal): Bit {
  return signal === 'CLR' ? 0 : 1;
}

export type WaveEvent =
  | {
      kind: 'edge';
      k: number;
      t: number;
      qBefore: Bit;
      q: Bit;
      /** Set when an async input was low at this edge, so the clock was ignored. */
      forcedBy?: AsyncSignal;
      /** Set on the first clocked edge after an async pulse (it uses the held value). */
      afterPulse?: AsyncSignal;
    }
  | { kind: 'async'; signal: AsyncSignal; t: number; qBefore: Bit; q: Bit };

export type WaveSolution = {
  events: WaveEvent[];
  /** Q change points, starting at (0, q0). */
  timeline: { t: number; q: Bit }[];
  totalTime: number;
};

export function solveWaveform(
  type: FFType,
  q0: Bit,
  inputs: Inputs[],
  pulse?: AsyncPulse,
): WaveSolution {
  const n = inputs.length;
  const raw: { t: number; edge?: number; async?: true }[] = [];
  for (let k = 1; k <= n; k++) raw.push({ t: edgeTime(k), edge: k });
  if (pulse) raw.push({ t: pulse.start, async: true });
  raw.sort((a, b) => a.t - b.t);

  const events: WaveEvent[] = [];
  const timeline: { t: number; q: Bit }[] = [{ t: 0, q: q0 }];
  let q = q0;
  let pulseSinceEdge: AsyncSignal | undefined;

  for (const ev of raw) {
    const qBefore = q;
    if (ev.async && pulse) {
      q = forcedValue(pulse.signal);
      events.push({ kind: 'async', signal: pulse.signal, t: ev.t, qBefore, q });
      pulseSinceEdge = pulse.signal;
    } else if (ev.edge !== undefined) {
      const active = pulse && pulse.start <= ev.t && ev.t < pulse.end;
      const e: WaveEvent = { kind: 'edge', k: ev.edge, t: ev.t, qBefore, q };
      if (active) {
        q = forcedValue(pulse.signal);
        e.forcedBy = pulse.signal;
      } else {
        q = nextState(type, q, inputs[ev.edge - 1] as Inputs);
        // First clocked edge after the pulse: computed from the held value.
        if (pulseSinceEdge) e.afterPulse = pulseSinceEdge;
        pulseSinceEdge = undefined;
      }
      e.q = q;
      events.push(e);
    }
    if (q !== qBefore) timeline.push({ t: ev.t, q });
  }

  return { events, timeline, totalTime: UNITS_PER_PERIOD * n };
}
