/**
 * Flip-flop excitation ("input map") tables for sequential design (Marcovitz 7.1):
 * given q and the desired q★, which input values make the flip-flop do that?
 * X means "either value works" (a don't care).
 */
import { INPUT_NAMES, type Bit, type FFType } from '../flipflops/solve';

export type Cell = '0' | '1' | 'X';

const b = (v: Bit): Cell => (v === 1 ? '1' : '0');

/** Inputs needed to move a flip-flop of `type` from q to qn, keyed by input name. */
export function excitation(type: FFType, q: Bit, qn: Bit): Record<string, Cell> {
  switch (type) {
    case 'D':
      return { D: b(qn) };
    case 'T':
      return { T: b((q ^ qn) as Bit) };
    case 'SR':
      if (q === 0) return qn === 0 ? { S: '0', R: 'X' } : { S: '1', R: '0' };
      return qn === 0 ? { S: '0', R: '1' } : { S: 'X', R: '0' };
    case 'JK':
      if (q === 0) return qn === 0 ? { J: '0', K: 'X' } : { J: '1', K: 'X' };
      return qn === 0 ? { J: 'X', K: '1' } : { J: 'X', K: '0' };
  }
}

/** Short reason used in explanations, e.g. "JK 0→1 needs J=1; K doesn't matter". */
export function excitationReason(type: FFType, q: Bit, qn: Bit): string {
  const cells = excitation(type, q, qn);
  const names = INPUT_NAMES[type];
  const need = names.filter((n) => cells[n] !== 'X').map((n) => `${n}=${cells[n]}`);
  const free = names.filter((n) => cells[n] === 'X');
  const move = `${q}→${qn}`;
  const verb = type === 'D' ? 'copies D' : type === 'T' ? (q === qn ? 'must keep' : 'must toggle') : q === qn ? 'must stay' : qn === 1 ? 'must set' : 'must reset';
  return `${type} ${move} (${verb}) needs ${need.join(', ')}${free.length ? `; ${free.join(', ')} doesn't matter (X)` : ''}`;
}
