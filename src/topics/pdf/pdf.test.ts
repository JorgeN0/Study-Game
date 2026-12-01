import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng';
import {
  buildCourse,
  cleanPages,
  findDefinition,
  goodSentence,
  joinLines,
  normalizeLine,
  splitSentences,
} from './extract';
import { LECTURE } from './fixture.testutil';
import { defineLabel, genCloze, genDefine, genFromSlot, makeDeck, type ClozeRender, type DefineRender } from './generate';

const course = buildCourse(LECTURE, { id: 't', name: 'Memory', createdAt: 0 });

describe('extract: cleaning', () => {
  it('fixes ligatures and whitespace', () => {
    expect(normalizeLine('  ﬁnite   state machine ')).toBe('finite state machine');
  });

  it('drops repeated headers and page numbers, and finds titles by font size', () => {
    const clean = cleanPages(LECTURE);
    expect(clean.map((p) => p.title)).toEqual(['Why Caches Exist', 'Locality', 'Cache Lines', 'Mapping', 'Writes', 'Replacement']);
    for (const p of clean) {
      expect(p.lines.some((l) => l.includes('Lecture 4'))).toBe(false);
      expect(p.lines.some((l) => /^\d+$/.test(l))).toBe(false);
    }
  });

  it('joins hyphenated line breaks only when the joined word exists', () => {
    expect(joinLines(['Data goes to main mem-', 'ory directly.'], new Set(['memory']))).toEqual(['Data goes to main memory directly.']);
    expect(joinLines(['The JK flip-', 'flop toggles.'], new Set())).toEqual(['The JK flip-flop toggles.']);
  });

  it('starts a new segment at each bullet', () => {
    expect(joinLines(['• one two three', '• four five six'], new Set())).toEqual(['one two three', 'four five six']);
  });

  it('splits sentences but not after abbreviations', () => {
    expect(splitSentences('Caches are fast, e.g. SRAM is used. Memory is slow.')).toEqual([
      'Caches are fast, e.g. SRAM is used.',
      'Memory is slow.',
    ]);
  });

  it('rejects junk lines', () => {
    expect(goodSentence('See https://example.com for more details today')).toBe(false);
    expect(goodSentence('Too short')).toBe(false);
    expect(goodSentence('A cache line is the unit of data moved between memory levels.')).toBe(true);
  });

  it('finds definitions', () => {
    expect(findDefinition('A cache is a small, fast memory.')).toEqual(['cache', 'a small, fast memory']);
    expect(findDefinition('Direct mapping: each block goes in one line.')).toEqual(['Direct mapping', 'each block goes in one line.']);
    expect(findDefinition('Temporal locality means data is reused soon.')).toEqual(['Temporal locality', 'data is reused soon']);
    expect(findDefinition('It is a good idea to test.')).toBeUndefined();
  });
});

describe('extract: course', () => {
  it('finds the key terms of the lecture', () => {
    const keys = course.terms.map((t) => t.key);
    for (const k of ['cache line', 'main memory', 'spatial locality', 'temporal locality', 'dirty bit', 'write-back'])
      expect(keys, k).toContain(k);
  });

  it('attaches definitions from the PDF', () => {
    const cache = course.terms.find((t) => t.key === 'cache')!;
    expect(cache.definition).toBe('a small, fast memory that keeps copies of recently used data');
  });

  it('every term hit is the term text, and hits never overlap', () => {
    for (const s of course.sentences) {
      let last = -1;
      for (const h of s.hits) {
        expect(s.text.slice(h.start, h.end).toLowerCase()).toBe(course.terms[h.term]!.key);
        expect(h.start).toBeGreaterThanOrEqual(last);
        last = h.end;
      }
    }
  });

  it('rejoins the hyphenated "mem-ory" from page 5', () => {
    expect(course.sentences.some((s) => s.text.includes('main memory directly'))).toBe(true);
  });

  it('groups pages into levels that cover the document in order', () => {
    expect(course.levels.length).toBeGreaterThanOrEqual(2);
    let next = 1;
    for (const lv of course.levels) {
      expect(lv.pages[0]).toBe(next);
      expect(lv.sentenceIds.length).toBeGreaterThan(0);
      next = lv.pages[1] + 1;
    }
    expect(next).toBe(LECTURE.length + 1);
  });
});

describe('generate: property tests (every answer is the PDF’s own words)', () => {
  const seeds = (() => {
    const r = createRng(77);
    return Array.from({ length: 60 }, () => r.int(0, 0xffffffff));
  })();

  it('cloze: filling the blanks with the answers rebuilds the exact sentence; wrong options never appear in it', () => {
    let twoBlank = 0;
    let total = 0;
    course.levels.forEach((_, level) => {
      for (const seed of seeds) {
        for (const slot of makeDeck(course, level, seed)) {
          if (slot.kind !== 'cloze') continue;
          const p = genCloze(course, level, slot.sentence, seed);
          const r = p.render as ClozeRender;
          const s = course.sentences[slot.sentence]!;
          const rebuilt = r.parts.map((x) => ('text' in x ? x.text : p.steps[x.blank]!.answer)).join('');
          expect(rebuilt).toBe(s.text);
          for (const step of p.steps) {
            expect(step.choices).toContain(step.answer);
            expect(step.choices.length).toBeGreaterThanOrEqual(2);
            expect(new Set(step.choices.map((c) => c.toLowerCase())).size).toBe(step.choices.length);
            for (const c of step.choices) if (c !== step.answer) expect(s.text.toLowerCase()).not.toContain(c.toLowerCase());
            expect(step.explain).toContain(`Page ${s.page}`);
          }
          total++;
          if (p.steps.length === 2) twoBlank++;
        }
      }
    });
    expect(total).toBeGreaterThan(200);
    expect(twoBlank).toBeGreaterThan(0);
  });

  it('define: the answer is the term the PDF defines, with that definition as the clue', () => {
    let n = 0;
    course.levels.forEach((_, level) => {
      for (const seed of seeds.slice(0, 20))
        for (const slot of makeDeck(course, level, seed)) {
          if (slot.kind !== 'define') continue;
          const p = genDefine(course, level, slot.term, seed);
          const t = course.terms[slot.term]!;
          expect(p.steps[0]!.answer.toLowerCase()).toBe(t.key);
          expect(p.steps[0]!.answer).toBe(defineLabel(t));
          expect((p.render as DefineRender).clue).toBe(t.definition);
          expect(p.steps[0]!.choices).toContain(p.steps[0]!.answer);
          // every option uses the same casing rule
          for (const c of p.steps[0]!.choices) expect(/^[A-Z0-9]/.test(c)).toBe(true);
          n++;
        }
    });
    expect(n).toBeGreaterThan(0);
  });

  it('is deterministic per seed, and different seeds give different decks', () => {
    const a = makeDeck(course, 0, 1);
    expect(makeDeck(course, 0, 1)).toEqual(a);
    expect(genFromSlot(course, 0, a[0]!, 5)).toEqual(genFromSlot(course, 0, a[0]!, 5));
    const orders = new Set(seeds.slice(0, 20).map((s) => JSON.stringify(makeDeck(course, 0, s))));
    expect(orders.size).toBeGreaterThan(10);
  });

  it('flagged sentences never come back', () => {
    const all = makeDeck(course, 0, 3).filter((s) => s.kind === 'cloze').map((s) => (s as { sentence: number }).sentence);
    const flagged = new Set(all.slice(0, 2));
    for (const seed of seeds) {
      for (const s of makeDeck(course, 0, seed, flagged)) if (s.kind === 'cloze') expect(flagged.has(s.sentence)).toBe(false);
    }
  });
});
