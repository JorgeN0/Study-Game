/**
 * Sequential Lab (CSCE 211, Marcovitz 6.1, 6.4, 7.1). Pure generators of
 * (seed, difficulty, options) → Problem. Every answer comes from a solver:
 * `trace` for state traces, `excitation` for design maps, and the flip-flop
 * `nextState` for analysis.
 */
import { createRng, type Rng } from '../../lib/rng';
import { action, FF_TYPES, INPUT_NAMES, nextState, type Bit, type FFType, type Inputs } from '../flipflops/solve';
import type { Difficulty, Problem, Step } from '../types';
import { excitation, excitationReason } from './excite';
import { allEnvs, evalSop, randomSop, showSop, type Env, type Sop } from './logic';
import { reachable, trace, type Machine, type MachineKind } from './machine';

export const TOPIC = 'sequential';
export type SeqMode = 'state-trace' | 'design-maps' | 'analysis';
export const SEQ_MODES: readonly SeqMode[] = ['state-trace', 'design-maps', 'analysis'];
export type SeqOptions = { types?: readonly FFType[] };

export type FFName = 'A' | 'B';
export type FFSpec = { name: FFName; type: FFType };

export type StateTraceRender = {
  kind: 'state-trace';
  machine: Machine;
  start: number;
  xs: Bit[];
  /** What each step fills in: z at time t, or the state q at time t. */
  cells: { row: 'q' | 'z'; t: number }[];
};

export type DesignRow = { q: Bit[]; x?: Bit; next: Bit[] };
export type DesignMapsRender = {
  kind: 'design-maps';
  ffs: FFSpec[];
  hasX: boolean;
  rows: DesignRow[];
  /** Flip-flops whose input columns are asked. */
  ask: FFSpec[];
  /** Step i fills row `row`, signal `signal` (e.g. "JA"). */
  cells: { row: number; signal: string }[];
};

export type AnalysisFF = FFSpec & { eqs: { input: string; text: string }[] };
export type AnalysisRender = {
  kind: 'analysis';
  ffs: AnalysisFF[];
  hasX: boolean;
  rows: { q: Bit[]; x?: Bit }[];
  /** Step i fills row `row`, flip-flop `ff`'s next state. */
  cells: { row: number; ff: FFName }[];
};

export type SeqRender = StateTraceRender | DesignMapsRender | AnalysisRender;

const STATE_NAMES = ['A', 'B', 'C', 'D', 'E'];
const BITS = ['0', '1'];
const BITS_X = ['0', '1', 'X'];

function typesFrom(o: SeqOptions): readonly FFType[] {
  return o.types && o.types.length > 0 ? o.types : FF_TYPES;
}

function makeInputs(type: FFType, vals: Record<string, Bit>): Inputs {
  switch (type) {
    case 'D':
      return { D: vals.D! };
    case 'T':
      return { T: vals.T! };
    case 'SR':
      return { S: vals.S!, R: vals.R! };
    case 'JK':
      return { J: vals.J!, K: vals.K! };
  }
}

/* ------------------------------------------------------------------ */
/* State Trace (6.1)                                                  */
/* ------------------------------------------------------------------ */

export function randomMachine(rng: Rng, kind: MachineKind, n: number): Machine {
  const states = STATE_NAMES.slice(0, n);
  for (let attempt = 0; attempt < 200; attempt++) {
    const next = states.map((): [number, number] => [rng.int(0, n - 1), rng.int(0, n - 1)]);
    const out = states.map((): [Bit, Bit] => {
      if (kind === 'moore') {
        const z = rng.bit();
        return [z, z];
      }
      return [rng.bit(), rng.bit()];
    });
    const m: Machine = { kind, states, next, out };
    const zs = new Set(out.flat());
    if (reachable(m, 0).size === n && zs.size === 2) return m;
  }
  // Deterministic fallback: a ring that toggles z.
  return {
    kind,
    states,
    next: states.map((_, i): [number, number] => [i, (i + 1) % n]),
    out: states.map((_, i): [Bit, Bit] => [(i % 2) as Bit, (i % 2) as Bit]),
  };
}

export function genStateTrace(seed: number, d: Difficulty): Problem<StateTraceRender> {
  const rng = createRng(seed);
  const kind: MachineKind = d === 'easy' ? 'moore' : d === 'trap' ? 'mealy' : rng.chance(0.5) ? 'moore' : 'mealy';
  const n = d === 'easy' ? 3 : 4;
  const len = d === 'easy' ? 4 : d === 'medium' ? 6 : 7;

  let machine = randomMachine(rng, kind, n);
  let xs: Bit[] = [];
  let tr = trace(machine, 0, []);
  for (let attempt = 0; attempt < 100; attempt++) {
    xs = Array.from({ length: len }, () => rng.bit());
    tr = trace(machine, 0, xs);
    if (new Set(tr.q).size >= Math.min(3, n) && new Set(tr.z).size === 2) break;
    if (attempt % 10 === 9) machine = randomMachine(rng, kind, n);
  }

  const S = (i: number) => machine.states[i]!;
  const steps: Step[] = [];
  const cells: StateTraceRender['cells'] = [];
  for (let t = 0; t < xs.length; t++) {
    const s = tr.q[t]!;
    const x = xs[t]!;
    const z = tr.z[t]!;
    cells.push({ row: 'z', t });
    steps.push({
      label: `z at t${t}`,
      choices: BITS,
      answer: String(z),
      explain:
        kind === 'moore'
          ? `Moore: z depends only on the state. In ${S(s)}, z = ${z}.`
          : `Mealy: z depends on the state and x. In ${S(s)} with x = ${x}, z = ${z}.`,
    });
    cells.push({ row: 'q', t: t + 1 });
    steps.push({
      label: `State at t${t + 1}`,
      choices: machine.states,
      answer: S(tr.q[t + 1]!),
      explain: `In ${S(s)} with x = ${x}, the table's next state is ${S(tr.q[t + 1]!)}.`,
    });
  }
  if (kind === 'moore') {
    const last = tr.q[xs.length]!;
    cells.push({ row: 'z', t: xs.length });
    steps.push({
      label: `z at t${xs.length}`,
      choices: BITS,
      answer: String(tr.z[xs.length]!),
      explain: `Past the last input, a Moore output is still known from the state: in ${S(last)}, z = ${tr.z[xs.length]}.`,
    });
  }

  return {
    id: `${TOPIC}.state-trace.${d}.${seed}`,
    topic: TOPIC,
    mode: 'state-trace',
    prompt:
      kind === 'moore'
        ? 'Moore machine, starting in A. For each input, fill z, then the next state.'
        : 'Mealy machine, starting in A. For each input, fill z (it uses x), then the next state.',
    render: { kind: 'state-trace', machine, start: 0, xs, cells },
    steps,
  };
}

/* ------------------------------------------------------------------ */
/* Design Maps (7.1)                                                  */
/* ------------------------------------------------------------------ */

function rowBits(q: Bit[], x?: Bit): string {
  return `AB=${q.join('')}` + (x === undefined ? '' : ` x=${x}`);
}

export function genDesignMaps(seed: number, d: Difficulty, o: SeqOptions = {}): Problem<DesignMapsRender> {
  const rng = createRng(seed);
  const types = typesFrom(o);
  const hasX = d === 'medium';
  const typeA = rng.pick(types);
  let typeB = typeA;
  if (d === 'trap') {
    const others = types.filter((t) => t !== typeA);
    if (others.length) typeB = rng.pick(others);
  }
  const ffs: FFSpec[] = [
    { name: 'A', type: typeA },
    { name: 'B', type: typeB },
  ];
  const ask = d === 'trap' ? ffs : [rng.pick(ffs)];

  const envs = allEnvs(hasX ? ['A', 'B', 'x'] : ['A', 'B']);
  let rows: DesignRow[] = [];
  for (let attempt = 0; attempt < 100; attempt++) {
    rows = envs.map((e) => ({ q: [e.A!, e.B!], x: hasX ? e.x : undefined, next: [rng.bit(), rng.bit()] }));
    // Make sure the asked flip-flops show at least 3 of the 4 kinds of move (0→0, 0→1, 1→0, 1→1).
    const ok = ask.every((f) => {
      const i = f.name === 'A' ? 0 : 1;
      return new Set(rows.map((r) => `${r.q[i]}${r.next[i]}`)).size >= 3;
    });
    if (ok) break;
  }

  const steps: Step[] = [];
  const cells: DesignMapsRender['cells'] = [];
  rows.forEach((r, ri) => {
    for (const f of ask) {
      const i = f.name === 'A' ? 0 : 1;
      const q = r.q[i]!;
      const qn = r.next[i]!;
      const cellsFor = excitation(f.type, q, qn);
      for (const input of INPUT_NAMES[f.type]) {
        const signal = `${input}${f.name}`;
        cells.push({ row: ri, signal });
        steps.push({
          label: `Row ${rowBits(r.q, r.x)}: ${signal}`,
          choices: f.type === 'D' || f.type === 'T' ? BITS : BITS_X,
          answer: cellsFor[input]!,
          explain: `${f.name} goes ${q}→${qn}: ${excitationReason(f.type, q, qn)}.`,
        });
      }
    }
  });

  return {
    id: `${TOPIC}.design-maps.${d}.${seed}`,
    topic: TOPIC,
    mode: 'design-maps',
    prompt:
      ask.length > 1
        ? `Fill the inputs for both flip-flops (A is ${typeA}, B is ${typeB}) so each row moves to its next state.`
        : `Fill ${ask[0]!.name}'s ${ask[0]!.type} inputs so each row moves to its next state.`,
    render: { kind: 'design-maps', ffs, hasX, rows, ask, cells },
    steps,
  };
}

/* ------------------------------------------------------------------ */
/* Circuit Analysis (6.4)                                             */
/* ------------------------------------------------------------------ */

type FFEqs = { spec: FFSpec; eqs: { input: string; sop: Sop }[] };

function inputValues(f: FFEqs, env: Env): Record<string, Bit> {
  const vals: Record<string, Bit> = {};
  for (const e of f.eqs) vals[e.input] = evalSop(e.sop, env);
  return vals;
}

function randomEqs(rng: Rng, spec: FFSpec, vars: readonly string[]): FFEqs {
  const names = INPUT_NAMES[spec.type];
  for (let attempt = 0; attempt < 100; attempt++) {
    const eqs = names.map((input) => ({ input, sop: randomSop(rng, vars, 2, 2) }));
    if (spec.type === 'SR') {
      const [s, r] = eqs;
      if (allEnvs(vars).some((env) => evalSop(s!.sop, env) === 1 && evalSop(r!.sop, env) === 1)) continue;
    }
    return { spec, eqs };
  }
  // SR fallback that never drives S=R=1: S = v, R = v′.
  const v = vars[vars.length - 1]!;
  return {
    spec,
    eqs: [
      { input: 'S', sop: [[{ v, neg: false }]] },
      { input: 'R', sop: [[{ v, neg: true }]] },
    ],
  };
}

export function analysisNext(ffs: FFEqs[], env: Env, name: FFName): Bit {
  const f = ffs.find((g) => g.spec.name === name)!;
  return nextState(f.spec.type, env[name]!, makeInputs(f.spec.type, inputValues(f, env)));
}

const VERB = { copy: 'copy', keep: 'keep', toggle: 'toggle', set: 'set', reset: 'reset' } as const;

export function genAnalysis(seed: number, d: Difficulty, o: SeqOptions = {}): Problem<AnalysisRender> {
  const rng = createRng(seed);
  const types = typesFrom(o);
  const hasX = d !== 'easy';
  const vars = hasX ? ['A', 'B', 'x'] : ['A', 'B'];
  const trapTypes = types.filter((t) => t === 'JK' || t === 'T');
  const pickType = () => (d === 'trap' && trapTypes.length ? rng.pick(trapTypes) : rng.pick(types));
  const tA = pickType();
  const tB = d === 'easy' ? tA : pickType();

  let ffs: FFEqs[] = [];
  const envs = allEnvs(vars);
  for (let attempt = 0; attempt < 100; attempt++) {
    ffs = [randomEqs(rng, { name: 'A', type: tA }, vars), randomEqs(rng, { name: 'B', type: tB }, vars)];
    // Skip boring circuits where a flip-flop's next state never changes.
    const boring = (['A', 'B'] as const).some((n) => new Set(envs.map((e) => analysisNext(ffs, e, n))).size < 2);
    if (!boring) break;
  }

  const steps: Step[] = [];
  const cells: AnalysisRender['cells'] = [];
  envs.forEach((env, ri) => {
    const rowText = vars.map((v) => `${v}=${env[v]}`).join(' ');
    for (const f of ffs) {
      const name = f.spec.name;
      const vals = inputValues(f, env);
      const inputs = makeInputs(f.spec.type, vals);
      const q = env[name]!;
      const qn = nextState(f.spec.type, q, inputs);
      const parts = f.eqs.map((e) => `${e.input}${name} = ${showSop(e.sop)} = ${vals[e.input]}`).join(', ');
      const act = VERB[action(f.spec.type, inputs)];
      cells.push({ row: ri, ff: name });
      steps.push({
        label: `Row ${rowText}: ${name}★`,
        choices: BITS,
        answer: String(qn),
        explain:
          f.spec.type === 'D'
            ? `${rowText}: ${parts}, so ${name}★ = ${qn}.`
            : `${rowText}: ${parts} → ${act}; ${name} was ${q}, so ${name}★ = ${qn}.`,
      });
    }
  });

  return {
    id: `${TOPIC}.analysis.${d}.${seed}`,
    topic: TOPIC,
    mode: 'analysis',
    prompt: 'Use the input equations to find each flip-flop’s next state, row by row.',
    render: {
      kind: 'analysis',
      ffs: ffs.map((f) => ({ ...f.spec, eqs: f.eqs.map((e) => ({ input: e.input, text: showSop(e.sop) })) })),
      hasX,
      rows: envs.map((e) => ({ q: [e.A!, e.B!], x: hasX ? e.x : undefined })),
      cells,
    },
    steps,
  };
}

export const seqGenerators: Record<SeqMode, (seed: number, d: Difficulty, o?: SeqOptions) => Problem> = {
  'state-trace': (s, d) => genStateTrace(s, d),
  'design-maps': genDesignMaps,
  analysis: genAnalysis,
};

export function generateSeq(mode: SeqMode, seed: number, d: Difficulty, o: SeqOptions = {}): Problem {
  return seqGenerators[mode](seed, d, o);
}
