/**
 * Small switching-algebra helpers: sum-of-products expressions over named
 * variables (A, B, x). Pure, no DOM. Used by the analysis generator.
 */
import type { Rng } from '../../lib/rng';
import type { Bit } from '../flipflops/solve';

export type Lit = { v: string; neg: boolean };
/** A product of literals. An empty term is the constant 1. */
export type Term = Lit[];
/** A sum of terms. An empty sum is the constant 0. */
export type Sop = Term[];
export type Env = Record<string, Bit>;

export function evalTerm(t: Term, env: Env): Bit {
  for (const l of t) {
    const v = env[l.v];
    if (v === undefined) throw new Error(`unbound variable ${l.v}`);
    if ((l.neg ? 1 - v : v) === 0) return 0;
  }
  return 1;
}

export function evalSop(e: Sop, env: Env): Bit {
  return e.some((t) => evalTerm(t, env) === 1) ? 1 : 0;
}

export function showLit(l: Lit): string {
  return l.neg ? `${l.v}′` : l.v;
}

/** Book notation: "x B′ + A′". Constants print as 0 and 1. */
export function showSop(e: Sop): string {
  if (e.length === 0) return '0';
  return e.map((t) => (t.length === 0 ? '1' : t.map(showLit).join(''))).join(' + ');
}

/** Every assignment of the variables, in ascending binary order (first variable is the MSB). */
export function allEnvs(vars: readonly string[]): Env[] {
  const out: Env[] = [];
  for (let n = 0; n < 1 << vars.length; n++) {
    const env: Env = {};
    vars.forEach((v, i) => {
      env[v] = ((n >> (vars.length - 1 - i)) & 1) as Bit;
    });
    out.push(env);
  }
  return out;
}

/** True when the expression has the same value for every assignment. */
export function isConstant(e: Sop, vars: readonly string[]): boolean {
  const vals = new Set(allEnvs(vars).map((env) => evalSop(e, env)));
  return vals.size === 1;
}

/**
 * A random, non-constant SoP with 1..maxTerms terms of 1..maxLits literals.
 * Terms never repeat a variable, and duplicate terms are dropped.
 */
export function randomSop(rng: Rng, vars: readonly string[], maxTerms: number, maxLits: number): Sop {
  for (let attempt = 0; attempt < 50; attempt++) {
    const nTerms = rng.int(1, maxTerms);
    const terms: Sop = [];
    const seen = new Set<string>();
    for (let i = 0; i < nTerms; i++) {
      const pool = [...vars];
      const nLits = rng.int(1, Math.min(maxLits, vars.length));
      const t: Term = [];
      for (let j = 0; j < nLits; j++) {
        const v = pool.splice(rng.int(0, pool.length - 1), 1)[0]!;
        t.push({ v, neg: rng.bit() === 1 });
      }
      t.sort((a, b) => vars.indexOf(a.v) - vars.indexOf(b.v));
      const key = showSop([t]);
      if (!seen.has(key)) {
        seen.add(key);
        terms.push(t);
      }
    }
    if (!isConstant(terms, vars)) return terms;
  }
  // Fallback that is never constant: a single literal.
  return [[{ v: vars[0]!, neg: false }]];
}
