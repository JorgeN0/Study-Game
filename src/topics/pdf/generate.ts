/**
 * Pure question generators for a PDF class. (seed, course, level) → Problem.
 *
 * Correct by construction: every answer is the exact text that appears in the
 * PDF sentence (cloze) or the term the PDF itself defines (define). Wrong options
 * are other key terms from the same PDF that do not appear in that sentence.
 */
import { createRng, type Rng } from '../../lib/rng';
import type { Problem, Step } from '../types';
import type { Course, Sentence, Term, TermHit } from './types';

export type ClozeRender = {
  kind: 'cloze';
  page: number;
  sentenceId: number;
  /** Text pieces and blanks, in order. Blank i is answered by step i. */
  parts: ({ text: string } | { blank: number })[];
};
export type DefineRender = { kind: 'define'; page: number; sentenceId: number; clue: string };
export type PdfRender = ClozeRender | DefineRender;
export type PdfProblem = Problem<PdfRender>;

/** One entry in a fight's shuffled deck. */
export type Slot = { kind: 'cloze'; sentence: number } | { kind: 'define'; term: number };

const MAX_CHOICES = 4;

export function levelTermSet(course: Course, level: number): Set<number> {
  const set = new Set<number>();
  for (const id of course.levels[level]?.sentenceIds ?? []) for (const h of course.sentences[id]!.hits) set.add(h.term);
  return set;
}

/** Shuffled deck of question slots for a level, skipping flagged sentences. */
export function makeDeck(course: Course, level: number, seed: number, flagged: ReadonlySet<number> = new Set()): Slot[] {
  const rng = createRng(seed);
  const lv = course.levels[level];
  if (!lv) return [];
  const ids = lv.sentenceIds.filter((id) => !flagged.has(id) && course.sentences[id]!.hits.length > 0);
  const slots: Slot[] = ids.map((sentence) => ({ kind: 'cloze', sentence }));
  const inLevel = new Set(ids);
  course.terms.forEach((t, i) => {
    if (t.defSentence !== undefined && t.definition && inLevel.has(t.defSentence)) slots.push({ kind: 'define', term: i });
  });
  return shuffle(rng, slots).filter((s) => canBuild(course, level, s));
}

export function canBuild(course: Course, level: number, slot: Slot): boolean {
  if (slot.kind === 'cloze') {
    const s = course.sentences[slot.sentence]!;
    return s.hits.some((h) => distractorPool(course, level, s, h.term, [h.term]).length >= 1);
  }
  const t = course.terms[slot.term]!;
  const s = course.sentences[t.defSentence!]!;
  return distractorPool(course, level, s, slot.term, [slot.term]).length >= 1;
}

export function shuffle<T>(rng: Rng, xs: readonly T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/**
 * Terms that may serve as wrong options for a blank: not the answer, not written
 * anywhere in the sentence, and not a sub/super-phrase of the answer.
 */
export function distractorPool(course: Course, level: number, s: Sentence, answerTerm: number, exclude: number[]): number[] {
  const lower = s.text.toLowerCase();
  const ans = course.terms[answerTerm]!;
  const ok = (i: number) => {
    if (exclude.includes(i)) return false;
    const t = course.terms[i]!;
    if (lower.includes(t.key)) return false;
    if (t.key.includes(ans.key) || ans.key.includes(t.key)) return false;
    return true;
  };
  const all = course.terms.map((_, i) => i).filter(ok);
  // Prefer same level and same shape (acronym vs word, similar length) so the answer doesn't stand out.
  const inLevel = levelTermSet(course, level);
  const score = (i: number) => {
    const t = course.terms[i]!;
    return (inLevel.has(i) ? 2 : 0) + (t.acronym === ans.acronym ? 2 : 0) + (Math.abs(t.words - ans.words) <= 1 ? 1 : 0);
  };
  return all.sort((a, b) => score(b) - score(a) || a - b);
}

function caseLike(answerSurface: string, atStart: boolean, t: Term): string {
  if (t.acronym) return t.text;
  const base = t.midText ?? t.text;
  if (atStart) return base.charAt(0).toUpperCase() + base.slice(1);
  if (/^[a-z]/.test(answerSurface) && /^[A-Z][a-z]/.test(base) && !t.midText) return base.charAt(0).toLowerCase() + base.slice(1);
  return base;
}

function pickDistractors(rng: Rng, pool: number[], n: number): number[] {
  // take from the best-scored third first, randomly, then fill
  const top = pool.slice(0, Math.max(n * 2, Math.ceil(pool.length / 3)));
  const chosen = shuffle(rng, top).slice(0, n);
  if (chosen.length < n) for (const i of pool) if (!chosen.includes(i) && chosen.length < n) chosen.push(i);
  return chosen;
}

function choicesFor(rng: Rng, course: Course, level: number, s: Sentence, hit: TermHit, allAnswerTerms: number[]): string[] {
  const surface = s.text.slice(hit.start, hit.end);
  const pool = distractorPool(course, level, s, hit.term, allAnswerTerms);
  const picked = pickDistractors(rng, pool, MAX_CHOICES - 1);
  const seen = new Set([surface.toLowerCase()]);
  const opts = [surface];
  for (const i of picked) {
    const c = caseLike(surface, hit.start === 0, course.terms[i]!);
    if (!seen.has(c.toLowerCase())) {
      seen.add(c.toLowerCase());
      opts.push(c);
    }
  }
  return shuffle(rng, opts);
}

/** Quote for explanations: the full sentence, trimmed around `focus` if long. */
export function quote(text: string, focus: number, max = 140): string {
  if (text.length <= max) return text;
  const start = Math.max(0, Math.min(focus - max / 2, text.length - max));
  const slice = text.slice(start, start + max).trim();
  return `${start > 0 ? '…' : ''}${slice}${start + max < text.length ? '…' : ''}`;
}

export function genCloze(course: Course, level: number, sentenceId: number, seed: number): PdfProblem {
  const rng = createRng(seed);
  const s = course.sentences[sentenceId]!;
  const usable = s.hits.filter((h) => distractorPool(course, level, s, h.term, [h.term]).length >= 1);
  if (usable.length === 0) throw new Error(`sentence ${sentenceId} has no usable blank`);

  // One blank usually; two (distinct terms) sometimes, for an extra rewarded step.
  let blanks = [rng.pick(usable)];
  const others = usable.filter((h) => h.term !== blanks[0]!.term);
  if (others.length > 0 && rng.chance(0.35)) blanks.push(rng.pick(others));
  blanks = blanks.sort((a, b) => a.start - b.start);
  const answerTerms = blanks.map((b) => b.term);

  const parts: ClozeRender['parts'] = [];
  let pos = 0;
  blanks.forEach((b, i) => {
    if (b.start > pos) parts.push({ text: s.text.slice(pos, b.start) });
    parts.push({ blank: i });
    pos = b.end;
  });
  if (pos < s.text.length) parts.push({ text: s.text.slice(pos) });

  const steps: Step[] = blanks.map((b, i) => ({
    label: blanks.length > 1 ? `Blank ${i + 1}` : 'Blank',
    choices: choicesFor(rng, course, level, s, b, answerTerms),
    answer: s.text.slice(b.start, b.end),
    explain: `Page ${s.page} says: “${quote(s.text, b.start)}”`,
  }));

  return {
    id: `pdf:${course.id}.cloze.${sentenceId}.${seed}`,
    topic: `pdf:${course.id}`,
    mode: 'cloze',
    prompt: blanks.length > 1 ? 'Fill both blanks, left to right.' : 'Fill the blank.',
    render: { kind: 'cloze', page: s.page, sentenceId, parts },
    steps,
  };
}

/** Same casing for every option, so capitalization never gives the answer away. */
export function defineLabel(t: Term): string {
  if (t.acronym) return t.text;
  const base = t.midText ?? t.text;
  return base.charAt(0).toUpperCase() + base.slice(1);
}

export function genDefine(course: Course, level: number, termIdx: number, seed: number): PdfProblem {
  const rng = createRng(seed);
  const t = course.terms[termIdx]!;
  const s = course.sentences[t.defSentence!]!;
  const pool = distractorPool(course, level, s, termIdx, [termIdx]);
  const picked = pickDistractors(rng, pool, MAX_CHOICES - 1);
  const answer = defineLabel(t);
  const seen = new Set([answer.toLowerCase()]);
  const opts = [answer];
  for (const i of picked) {
    const c = defineLabel(course.terms[i]!);
    if (!seen.has(c.toLowerCase())) {
      seen.add(c.toLowerCase());
      opts.push(c);
    }
  }
  return {
    id: `pdf:${course.id}.define.${termIdx}.${seed}`,
    topic: `pdf:${course.id}`,
    mode: 'define',
    prompt: `Which term does page ${s.page} describe?`,
    render: { kind: 'define', page: s.page, sentenceId: s.id, clue: t.definition! },
    steps: [{ label: 'Term', choices: shuffle(rng, opts), answer, explain: `Page ${s.page} says: “${quote(s.text, 0)}”` }],
  };
}

export function genFromSlot(course: Course, level: number, slot: Slot, seed: number): PdfProblem {
  return slot.kind === 'cloze' ? genCloze(course, level, slot.sentence, seed) : genDefine(course, level, slot.term, seed);
}
