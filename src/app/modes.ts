/**
 * The arcade's catalog: every playable mode, which group (topic pack) it
 * belongs to, and which class cabinet shows it. The single place that maps
 * a mode id to its generator.
 */
import { generate as generateFF, type Mode as FFMode } from '../topics/flipflops/generate';
import type { FFType } from '../topics/flipflops/solve';
import { generateSeq, type SeqMode } from '../topics/sequential/generate';
import type { Difficulty, Problem } from '../topics/types';
import type { IconName } from '../ui/icons';

export type AnyMode = FFMode | SeqMode;
export type ModeGroup = 'flipflops' | 'sequential';
export type CabinetId = 'csce211' | 'csce416' | 'math142' | 'csce240';

export const MODE_INFO: Record<AnyMode, { name: string; blurb: string; icon: IconName; group: ModeGroup }> = {
  'rule-rush': { name: 'Rule Rush', blurb: 'One tick. Find q★. Fast warm-up.', icon: 'bolt', group: 'flipflops' },
  'tick-chain': { name: 'Tick Chain', blurb: '4–6 ticks in a row. Each answer feeds the next.', icon: 'chain', group: 'flipflops' },
  waveform: { name: 'Waveform', blurb: 'Exam format. Read the timing diagram edge by edge.', icon: 'wave', group: 'flipflops' },
  'clear-boss': { name: 'Clear Boss', blurb: 'Waveform plus a CLR′ or PRE′ pulse. Spot the override.', icon: 'crown', group: 'flipflops' },
  'state-trace': { name: 'State Trace', blurb: 'Moore and Mealy tables. Trace z and the next state, input by input.', icon: 'chain', group: 'sequential' },
  'design-maps': { name: 'Design Maps', blurb: 'State table → flip-flop inputs, with the X don’t-cares. (7.1)', icon: 'chart', group: 'sequential' },
  analysis: { name: 'Circuit Analysis', blurb: 'Input equations → next-state table, row by row. (6.4)', icon: 'bolt', group: 'sequential' },
};

export const ALL_MODES = Object.keys(MODE_INFO) as AnyMode[];

export const GROUPS: Record<ModeGroup, { title: string; cabinet: CabinetId; diff: Record<Difficulty, string> }> = {
  flipflops: {
    title: 'Flip-Flops',
    cabinet: 'csce211',
    diff: { easy: '4 edges / ticks', medium: '6 edges / 5–6 ticks', trap: 'Held T=1 or JK=11 across edges' },
  },
  sequential: {
    title: 'Sequential Lab',
    cabinet: 'csce211',
    diff: { easy: 'Moore traces · 4-row tables', medium: 'Mealy or Moore · 8 rows with input x', trap: 'Mealy traces · mixed flip-flop types' },
  },
};

export type Cabinet = {
  id: CabinetId;
  code: string;
  name: string;
  /** Local date of the final, YYYY-MM-DD. */
  final: string;
  groups: ModeGroup[];
  blurb: string;
};

export const CABINETS: Cabinet[] = [
  { id: 'csce211', code: 'CSCE 211', name: 'Logic Design', final: '2026-12-08', groups: ['flipflops', 'sequential'], blurb: 'Flip-flops, state traces, design maps, analysis.' },
  { id: 'csce416', code: 'CSCE 416', name: 'Networking', final: '2026-12-08', groups: [], blurb: 'Packet Lab: delays, TCP, routing, CRC. Coming next.' },
  { id: 'math142', code: 'MATH 142', name: 'Calculus II', final: '2026-12-10', groups: [], blurb: 'Series Forge: convergence, power series, integrals. Coming soon.' },
  { id: 'csce240', code: 'CSCE 240', name: 'C++', final: '2026-12-11', groups: [], blurb: 'Trace Runner: output, inheritance, rule of three. Coming soon.' },
];

export function cabinetOf(mode: AnyMode): CabinetId {
  return GROUPS[MODE_INFO[mode].group].cabinet;
}

export function modesOf(group: ModeGroup): AnyMode[] {
  return ALL_MODES.filter((m) => MODE_INFO[m].group === group);
}

export function generateAny(mode: AnyMode, seed: number, d: Difficulty, types: readonly FFType[]): Problem {
  if (MODE_INFO[mode].group === 'sequential') return generateSeq(mode as SeqMode, seed, d, { types });
  return generateFF(mode as FFMode, seed, d, { types });
}

/** Whole days from today (local) until a YYYY-MM-DD date; negative once it has passed. */
export function daysUntil(date: string, now: Date): number {
  const [y, m, d] = date.split('-').map(Number);
  const target = new Date(y!, m! - 1, d!);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}
