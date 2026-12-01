/**
 * Pure problem generators: (seed, difficulty, options) → Problem.
 * No Math.random, no DOM. Every answer comes from solve.ts.
 */
import { createRng, type Rng } from '../../lib/rng';
import type { Difficulty, Problem, Step } from '../types';
import { explainTick, explainWaveEvent, sigName } from './explain';
import {
  FF_TYPES,
  allInputs,
  edgeTime,
  forcedValue,
  nextState,
  solveWaveform,
  type AsyncPulse,
  type AsyncSignal,
  type Bit,
  type FFType,
  type Inputs,
  type WaveEvent,
  type WaveSolution,
} from './solve';

export const TOPIC = 'flipflops';
export type Mode = 'rule-rush' | 'tick-chain' | 'waveform' | 'clear-boss';
export type FFOptions = { types?: readonly FFType[] };

const BIN = ['0', '1'];

export type RuleRushRender = { type: FFType; q: Bit; inputs: Inputs };
export type TickChainRender = { type: FFType; q0: Bit; rows: Inputs[] };
export type WaveformRender = {
  type: FFType;
  q0: Bit;
  inputs: Inputs[];
  pulse?: AsyncPulse;
  solution: WaveSolution;
  /** The solver event each step asks about, aligned with problem.steps. */
  stepEvents: WaveEvent[];
};

function chooseTypes(options: FFOptions): readonly FFType[] {
  const t = (options.types ?? FF_TYPES).filter((x) => FF_TYPES.includes(x));
  return t.length > 0 ? t : FF_TYPES;
}

/** Trap needs a held T=1 or JK=11, so prefer T/JK when the trap is on and available. */
function chooseType(rng: Rng, types: readonly FFType[], trap: boolean): FFType {
  if (trap) {
    const trappable = types.filter((t) => t === 'T' || t === 'JK');
    if (trappable.length > 0) return rng.pick(trappable);
  }
  return rng.pick(types);
}

function trapInputs(type: FFType): Inputs | undefined {
  if (type === 'T') return { T: 1 };
  if (type === 'JK') return { J: 1, K: 1 };
  return undefined;
}

/** Random inputs; in trap mode, a held T=1 / JK=11 run of `run` ticks somewhere in the middle. */
function makeInputs(rng: Rng, type: FFType, n: number, trap: boolean, run = 3): Inputs[] {
  const all = allInputs(type);
  const rows = Array.from({ length: n }, () => rng.pick(all));
  const held = trap ? trapInputs(type) : undefined;
  if (held) {
    const start = rng.int(0, n - run);
    for (let i = start; i < start + run; i++) rows[i] = { ...held } as Inputs;
  }
  return rows;
}

function id(mode: Mode, type: FFType, difficulty: Difficulty, seed: number): string {
  return `${TOPIC}.${mode}.${type}.${difficulty}.${seed}`;
}

/* ---------------- Rule Rush ---------------- */

export function genRuleRush(
  seed: number,
  difficulty: Difficulty,
  options: FFOptions = {},
): Problem<RuleRushRender> {
  const rng = createRng(seed);
  const trap = difficulty === 'trap';
  const type = chooseType(rng, chooseTypes(options), trap);
  const q = rng.bit();
  const held = trapInputs(type);
  const inputs = trap && held && rng.chance(0.6) ? held : rng.pick(allInputs(type));
  return {
    id: id('rule-rush', type, difficulty, seed),
    topic: TOPIC,
    mode: 'rule-rush',
    prompt: `${type} flip-flop. What is q★ after the trailing edge?`,
    render: { type, q, inputs },
    steps: [
      {
        label: 'q★',
        choices: BIN,
        answer: String(nextState(type, q, inputs)),
        explain: explainTick(type, q, inputs),
      },
    ],
  };
}

/* ---------------- Tick Chain ---------------- */

export function genTickChain(
  seed: number,
  difficulty: Difficulty,
  options: FFOptions = {},
): Problem<TickChainRender> {
  const rng = createRng(seed);
  const trap = difficulty === 'trap';
  const type = chooseType(rng, chooseTypes(options), trap);
  const n = difficulty === 'easy' ? 4 : difficulty === 'medium' ? rng.int(5, 6) : 6;
  const q0 = rng.bit();
  const rows = makeInputs(rng, type, n, trap);
  const steps: Step[] = [];
  let q = q0;
  rows.forEach((inputs, i) => {
    const next = nextState(type, q, inputs);
    steps.push({ label: `Tick ${i + 1}`, choices: BIN, answer: String(next), explain: explainTick(type, q, inputs) });
    q = next;
  });
  return {
    id: id('tick-chain', type, difficulty, seed),
    topic: TOPIC,
    mode: 'tick-chain',
    prompt: `${type} flip-flop, starting at q = ${q0}. Find q★ for each tick.`,
    render: { type, q0, rows },
    steps,
  };
}

/* ---------------- Waveform & Clear Boss ---------------- */

function waveSteps(type: FFType, inputs: Inputs[], solution: WaveSolution): { steps: Step[]; stepEvents: WaveEvent[] } {
  const steps = solution.events.map((ev) => ({
    label: ev.kind === 'edge' ? `Edge ${ev.k}` : `${sigName(ev.signal)} drops`,
    choices: BIN,
    answer: String(ev.q),
    explain: explainWaveEvent(type, ev, inputs),
  }));
  return { steps, stepEvents: solution.events };
}

export function genWaveform(
  seed: number,
  difficulty: Difficulty,
  options: FFOptions = {},
): Problem<WaveformRender> {
  const rng = createRng(seed);
  const trap = difficulty === 'trap';
  const type = chooseType(rng, chooseTypes(options), trap);
  const n = difficulty === 'easy' ? 4 : 6;
  const q0 = rng.bit();
  const inputs = makeInputs(rng, type, n, trap);
  const solution = solveWaveform(type, q0, inputs);
  const ws = waveSteps(type, inputs, solution);
  return {
    id: id('waveform', type, difficulty, seed),
    topic: TOPIC,
    mode: 'waveform',
    prompt: `${type} flip-flop, trailing-edge triggered. Q starts at ${q0}. Find Q after each edge.`,
    render: { type, q0, inputs, solution, stepEvents: ws.stepEvents },
    steps: ws.steps,
  };
}

/** Odd times never coincide with an edge (8i+4) or an input change (8i+6). */
function placePulse(rng: Rng, n: number): { start: number; end: number; covers: boolean } {
  if (rng.chance(0.5)) {
    // Covers 1 or 2 edges, and leaves at least one clocked edge after it.
    const span = rng.pick([1, 2]);
    const k = rng.int(2, n - span); // first covered edge
    const start = edgeTime(k) - rng.pick([1, 3]);
    const end = edgeTime(k + span - 1) + rng.pick([1, 3]);
    return { start, end, covers: true };
  }
  // Falls between edge j and j+1, touching neither.
  const j = rng.int(1, n - 1);
  const start = edgeTime(j) + rng.pick([1, 3]);
  const end = rng.pick([start + 2, edgeTime(j + 1) - 1].filter((e) => e > start && e < edgeTime(j + 1)));
  return { start, end, covers: false };
}

function qAt(solution: WaveSolution, t: number): Bit {
  let q = solution.timeline[0]?.q ?? 0;
  for (const p of solution.timeline) if (p.t <= t) q = p.q;
  return q;
}

export function genClearBoss(
  seed: number,
  difficulty: Difficulty,
  options: FFOptions = {},
): Problem<WaveformRender> {
  const rng = createRng(seed);
  const trap = difficulty === 'trap';
  const type = chooseType(rng, chooseTypes(options), trap);
  const n = difficulty === 'easy' ? 4 : 6;
  const q0 = rng.bit();
  const inputs = makeInputs(rng, type, n, trap, n === 4 ? 2 : 3);
  const { start, end } = placePulse(rng, n);
  // Usually pick the signal that actually changes Q, so the override is visible.
  const qThen = qAt(solveWaveform(type, q0, inputs), start);
  const changing: AsyncSignal = forcedValue('CLR') !== qThen ? 'CLR' : 'PRE';
  const signal: AsyncSignal = rng.chance(0.75) ? changing : changing === 'CLR' ? 'PRE' : 'CLR';
  const pulse: AsyncPulse = { signal, start, end };
  const solution = solveWaveform(type, q0, inputs, pulse);
  const ws = waveSteps(type, inputs, solution);
  return {
    id: id('clear-boss', type, difficulty, seed),
    topic: TOPIC,
    mode: 'clear-boss',
    prompt: `${type} flip-flop with an active-low ${sigName(signal)}. Q starts at ${q0}. Watch the ${sigName(signal)} row.`,
    render: { type, q0, inputs, pulse, solution, stepEvents: ws.stepEvents },
    steps: ws.steps,
  };
}

/* ---------------- Dispatch ---------------- */

export const generators: Record<Mode, (seed: number, d: Difficulty, o?: FFOptions) => Problem> = {
  'rule-rush': genRuleRush,
  'tick-chain': genTickChain,
  waveform: genWaveform,
  'clear-boss': genClearBoss,
};

export function generate(mode: Mode, seed: number, difficulty: Difficulty, options: FFOptions = {}): Problem {
  return generators[mode](seed, difficulty, options);
}
