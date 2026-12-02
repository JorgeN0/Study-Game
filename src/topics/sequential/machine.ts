/**
 * State tables and timing traces (Marcovitz 6.1). A machine has one input x
 * and one output z. Moore: z depends only on the state. Mealy: z depends on
 * the state and x.
 */
import type { Bit } from '../flipflops/solve';

export type MachineKind = 'moore' | 'mealy';

export type Machine = {
  kind: MachineKind;
  /** State names, e.g. ['A', 'B', 'C']. */
  states: string[];
  /** next[s][x] = next state index. */
  next: [number, number][];
  /** out[s][x] = z. For Moore machines out[s][0] === out[s][1]. */
  out: [Bit, Bit][];
};

export function zOf(m: Machine, s: number, x: Bit): Bit {
  return m.out[s]![x];
}

export type Trace = {
  /** q[t] for t = 0..n (q[n] is the state after the last input). */
  q: number[];
  /** z[t] for t = 0..n-1, plus z[n] for Moore machines (known from q[n] alone). */
  z: Bit[];
};

/** Run the machine from `start` on inputs xs. */
export function trace(m: Machine, start: number, xs: readonly Bit[]): Trace {
  const q = [start];
  const z: Bit[] = [];
  for (let t = 0; t < xs.length; t++) {
    const s = q[t]!;
    const x = xs[t]!;
    z.push(zOf(m, s, x));
    q.push(m.next[s]![x]);
  }
  if (m.kind === 'moore') z.push(zOf(m, q[xs.length]!, 0));
  return { q, z };
}

/** States reachable from `start`. */
export function reachable(m: Machine, start: number): Set<number> {
  const seen = new Set([start]);
  const stack = [start];
  while (stack.length) {
    const s = stack.pop()!;
    for (const n of m.next[s]!) {
      if (!seen.has(n)) {
        seen.add(n);
        stack.push(n);
      }
    }
  }
  return seen;
}
