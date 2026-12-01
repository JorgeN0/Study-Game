/**
 * Pure PDF text → Course pipeline. No DOM, no randomness.
 *
 *   lines per page → drop repeated headers/footers → find slide titles →
 *   rebuild sentences → find key terms (frequency + "X is ..." definitions) →
 *   locate terms in sentences → group pages into levels
 */
import type { Course, Level, PdfPage, Sentence, Term, TermHit } from './types';

const STOP = new Set(
  `a an the and or but if then else of to in on at by for with from as into onto over under about above below
  is are was were be been being am do does did done has have had having can could will would shall should may might must
  this that these those it its they them their there here we you your our i he she his her him us
  not no yes so such than too very just only also more most less least much many some any each every all both either neither
  which who whom whose what when where why how one two three first second next last new used use uses using
  same other another between through during before after while because since until upon within without per via
  e.g i.e etc vs figure fig slide page chapter section example examples note notes see shown show shows following
  get gets got make makes made like way ways called thing things lot lots let lets well always never often`
    .split(/\s+/)
    .filter(Boolean),
);

/** Everyday words that are never key terms on their own and never start/end one. */
const COMMON = new Set(
  `again likely often usually always recently soon simple simply large larger small smaller fast faster slow slower
  good better best bad high higher low lower real cheap cheaper old oldest older newer every whole certain general
  specific common important possible different similar basic keep keeps kept create creates created compare
  compares compared hold holds held mean means meant update updates updated read reads give gives given find finds found
  help helps cause causes caused happen happens run runs sit sits allow allows allowed need needs needed want wants take
  takes taken put puts called known based part parts kind kinds type types number numbers value values time times case
  cases point points place step steps result results problem problems question questions answer answers idea ideas
  reason reasons information data stuff look looks seen works work working able actually really still even around
  include includes including contain contains contained become becomes became change changes changed start starts end
  ends begin begins lead leads move moves moved store stores stored stay stays track tracks save saves mark marks`
    .split(/\s+/)
    .filter(Boolean),
);

const LIGATURES: Record<string, string> = { 'ﬁ': 'fi', 'ﬂ': 'fl', 'ﬀ': 'ff', 'ﬃ': 'ffi', 'ﬄ': 'ffl' };
const BULLET = /^\s*(?:[•▪◦●○■□►▶▸‣⁃–—*·-]|\(?\d{1,2}[.)]|\(?[a-hA-H][.)])\s+/;

export function normalizeLine(s: string): string {
  return s
    .replace(/[ﬁﬂﬀﬃﬄ]/g, (c) => LIGATURES[c] ?? c)
    .replace(/[  -​]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function boilerKey(s: string): string {
  return s.toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
}

function isPageNumberish(s: string): boolean {
  return /^(page\s*)?#?\d{1,4}(\s*(of|\/)\s*\d{1,4})?$/i.test(s.trim()) || /^[\d\s.\-–/]+$/.test(s);
}

function wordCount(s: string): number {
  return s.split(/\s+/).filter(Boolean).length;
}

function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}

type CleanPage = { page: number; title?: string; lines: string[] };

/** Remove headers/footers that repeat across pages, page numbers, and empty lines; detect titles. */
export function cleanPages(pages: PdfPage[]): CleanPage[] {
  const n = pages.length;
  const seen = new Map<string, number>();
  for (const p of pages) {
    const keys = new Set(p.lines.map((l) => boilerKey(normalizeLine(l.text))).filter(Boolean));
    for (const k of keys) seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  const repeatLimit = Math.max(3, Math.ceil(n * 0.4));
  const isBoiler = (t: string) => n >= 3 && (seen.get(boilerKey(t)) ?? 0) >= repeatLimit;

  return pages.map((p, i) => {
    const lines = p.lines
      .map((l) => ({ text: normalizeLine(l.text), size: l.size }))
      .filter((l) => l.text && !isPageNumberish(l.text) && !isBoiler(l.text));
    let title: string | undefined;
    if (lines.length > 0) {
      const med = median(lines.map((l) => l.size));
      const biggest = lines.reduce((a, b) => (b.size > a.size ? b : a));
      const first = lines[0]!;
      const titleish = (t: string) => wordCount(t) <= 10 && !/[.?!]$/.test(t) && t.length <= 80;
      if (biggest.size >= med * 1.15 && titleish(biggest.text)) title = biggest.text;
      else if (titleish(first.text) && lines.length > 1 && !BULLET.test(first.text)) title = first.text;
      if (title) {
        const idx = lines.findIndex((l) => l.text === title);
        lines.splice(idx, 1);
      }
    }
    return { page: i + 1, title, lines: lines.map((l) => l.text) };
  });
}

/** Join wrapped lines into segments; a bullet or a finished sentence starts a new segment. */
export function joinLines(lines: string[], knownWords: Set<string>): string[] {
  const segs: string[] = [];
  let cur = '';
  for (const raw of lines) {
    const isBullet = BULLET.test(raw);
    const line = raw.replace(BULLET, '').trim();
    if (!line) continue;
    const startsLower = /^[a-z(]/.test(line);
    const prevOpen = cur !== '' && !/[.!?:]$/.test(cur);
    if (cur && !isBullet && (startsLower || prevOpen) && wordCount(cur) < 60) {
      const m = cur.match(/([A-Za-z]+)-$/);
      const nextWord = line.match(/^([a-z]+)/)?.[1];
      if (m && nextWord) {
        // "infor-" + "mation": drop the hyphen only if the joined word exists elsewhere.
        const joined = (m[1]! + nextWord).toLowerCase();
        cur = knownWords.has(joined) ? cur.slice(0, -1) + line : cur + line;
      } else {
        cur = `${cur} ${line}`;
      }
    } else {
      if (cur) segs.push(cur);
      cur = line;
    }
  }
  if (cur) segs.push(cur);
  return segs;
}

const ABBREV = /\b(?:e\.g|i\.e|etc|vs|fig|eq|approx|no|dr|mr|mrs|ms|prof|st|cf|al)\.$/i;

export function splitSentences(seg: string): string[] {
  const out: string[] = [];
  let start = 0;
  const re = /[.!?]["')\]]?\s+(?=[A-Z0-9("'])/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(seg))) {
    const end = m.index + m[0].trimEnd().length;
    const piece = seg.slice(start, end);
    if (ABBREV.test(piece)) continue;
    out.push(piece.trim());
    start = m.index + m[0].length;
  }
  const rest = seg.slice(start).trim();
  if (rest) out.push(rest);
  return out;
}

export function goodSentence(s: string): boolean {
  const words = wordCount(s);
  if (words < 5 || words > 40) return false;
  if (/https?:|www\.|©|@/i.test(s)) return false;
  const letters = (s.match(/[A-Za-z]/g) ?? []).length;
  if (letters / s.length < 0.6) return false;
  const upper = (s.match(/[A-Z]/g) ?? []).length;
  if (upper / letters > 0.6) return false;
  return true;
}

/* ---------------- Terms ---------------- */

const TOKEN = /[A-Za-z][A-Za-z0-9′']*(?:-[A-Za-z0-9′']+)*/g;

function tokens(s: string): { t: string; i: number }[] {
  return [...s.matchAll(TOKEN)].map((m) => ({ t: m[0], i: m.index! }));
}

const isAcronym = (t: string) => /^[A-Z][A-Z0-9]{1,6}′?$/.test(t);
const isStop = (t: string) => STOP.has(t.toLowerCase());

/** "X is/are/refers to/means ..." or "X: ..." at the start of a sentence → [term, definition]. */
export function findDefinition(s: string): [string, string] | undefined {
  const d = rawDefinition(s);
  return d && okTermText(d[0]) ? d : undefined;
}

function rawDefinition(s: string): [string, string] | undefined {
  const lead = s.replace(/^(?:an?|the)\s+/i, '');
  const colon = lead.match(/^([A-Za-z][\w′'\- ]{1,40}?)\s*[:–—]\s+(.{8,})$/);
  if (colon && wordCount(colon[1]!) <= 4) return [colon[1]!.trim(), colon[2]!.trim()];
  const verb = lead.match(
    /^([A-Za-z][\w′'\-]*(?:\s+[A-Za-z][\w′'\-]*){0,3}?)\s+(?:is|are)\s+(?:called\s+|defined\s+as\s+|known\s+as\s+)?((?:an?|the|one|any|used|when|how|what|where)\b.{6,})$/i,
  );
  if (verb) return [verb[1]!.trim(), verb[2]!.replace(/[.]$/, '').trim()];
  const means = lead.match(/^([A-Za-z][\w′'\-]*(?:\s+[A-Za-z][\w′'\-]*){0,3}?)\s+(?:refers to|means|stands for|represents)\s+(.{6,})$/i);
  if (means) return [means[1]!.trim(), means[2]!.replace(/[.]$/, '').trim()];
  return undefined;
}

const isCommon = (w: string) => COMMON.has(w.toLowerCase());
const adverb = (w: string) => w.length > 4 && /ly$/i.test(w);

function okTermText(t: string): boolean {
  const ws = t.split(/\s+/);
  if (ws.length === 0 || ws.length > 4) return false;
  const first = ws[0]!;
  const last = ws[ws.length - 1]!;
  if (isStop(first) || isStop(last)) return false;
  if (isCommon(first) || isCommon(last) || adverb(first) || adverb(last)) return false;
  if (/[a-z]ed$/.test(last) && !isAcronym(last)) return false;
  if (/^(it|this|that|these|those|they|there|which|each|we|you)$/i.test(ws[0]!)) return false;
  if (t.length < 2 || t.length > 40) return false;
  return /[A-Za-z]/.test(t);
}

export function extractTerms(sentences: { text: string }[], titles: string[], maxTerms = 80): Term[] {
  type Cand = { key: string; forms: Map<string, number>; count: number; score: number; words: number; acronym: boolean };
  const cands = new Map<string, Cand>();
  const add = (form: string, bonus: number, countIt = true) => {
    if (!okTermText(form)) return;
    const key = form.toLowerCase();
    const c = cands.get(key) ?? { key, forms: new Map(), count: 0, score: 0, words: wordCount(form), acronym: isAcronym(form) };
    c.forms.set(form, (c.forms.get(form) ?? 0) + 1);
    if (countIt) c.count += 1;
    c.score += bonus;
    cands.set(key, c);
  };

  for (const s of sentences) {
    const toks = tokens(s.text);
    for (let i = 0; i < toks.length; i++) {
      for (let n = 1; n <= 3 && i + n <= toks.length; n++) {
        const slice = toks.slice(i, i + n);
        // n-grams must be contiguous words (no punctuation between)
        const span = s.text.slice(slice[0]!.i, slice[n - 1]!.i + slice[n - 1]!.t.length);
        if (/[,.;:()]/.test(span)) break;
        if (slice.some((x) => isStop(x.t))) continue;
        const one = slice[0]!.t;
        if (n === 1 && !isAcronym(one) && one.replace(/-/g, '').length < 5) continue;
        add(span, 0);
      }
    }
    const def = findDefinition(s.text);
    if (def) add(def[0], 6, false);
  }
  for (const t of titles) for (const c of cands.values()) if (t.toLowerCase().includes(c.key)) c.score += 1;

  // Merge plurals into the singular ("blocks" → "block").
  for (const c of [...cands.values()]) {
    const sing = c.key.endsWith('s') && !c.key.endsWith('ss') ? cands.get(c.key.slice(0, -1)) : undefined;
    if (sing) {
      sing.count += c.count;
      sing.score += c.score;
      cands.delete(c.key);
    }
  }
  const titleText = titles.join(' ').toLowerCase();
  const verbish = (w: string) => isCommon(w) || (/[a-z]s$/.test(w) && !/ss$/.test(w));
  const list = [...cands.values()]
    .filter((c) => c.count >= 2 || c.score >= 6)
    // single words need extra evidence: defined, in a title, an acronym, hyphenated, or frequent
    .filter((c) => c.words > 1 || c.acronym || c.score >= 6 || c.count >= 3 || c.key.includes('-') || titleText.includes(c.key));
  const strong = new Map(list.map((c) => [c.key, c]));
  const list2 = list
    // "cache line holds", "updates main memory": a term plus a verb-like word
    .filter((c) => {
      if (c.words < 2) return true;
      const ws = c.key.split(' ');
      const head = strong.get(ws.slice(0, -1).join(' '));
      const tail = strong.get(ws.slice(1).join(' '));
      if (head && head.count >= c.count && verbish(ws[ws.length - 1]!)) return false;
      if (tail && tail.count >= c.count && verbish(ws[0]!)) return false;
      return true;
    })
    .map((c) => ({ ...c, score: c.score + c.count * (c.words > 1 ? 1.6 : 1) + (c.acronym ? 1 : 0) }));

  // Drop sub-phrases mostly explained by a longer phrase ("flip" inside "flip flop").
  const kept = list2.filter(
    (c) => !list2.some((o) => o !== c && o.words > c.words && new RegExp(`\\b${escapeRe(c.key)}\\b`).test(o.key) && o.count >= c.count * 0.7),
  );
  kept.sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));

  return kept.slice(0, maxTerms).map((c) => {
    const text = [...c.forms.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]![0];
    return { text, key: c.key, count: c.count, acronym: c.acronym, words: c.words };
  });
}

export function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** All non-overlapping term hits in a sentence, longest terms first. */
export function findHits(text: string, terms: Term[]): TermHit[] {
  const hits: TermHit[] = [];
  const order = terms.map((t, i) => ({ t, i })).sort((a, b) => b.t.key.length - a.t.key.length);
  for (const { t, i } of order) {
    const re = new RegExp(`(?<![A-Za-z0-9′'-])${escapeRe(t.key)}(?![A-Za-z0-9′'-])`, t.acronym ? 'g' : 'gi');
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      const start = m.index;
      const end = start + m[0].length;
      if (!hits.some((h) => start < h.end && h.start < end)) hits.push({ term: i, start, end });
    }
  }
  return hits.sort((a, b) => a.start - b.start);
}

/* ---------------- Course ---------------- */

export type BuildOptions = { id: string; name: string; createdAt: number };

export function buildCourse(pages: PdfPage[], opts: BuildOptions): Course {
  const clean = cleanPages(pages);
  const allText = clean.flatMap((p) => p.lines).join(' ').toLowerCase();
  const knownWords = new Set(allText.match(/[a-z]+/g) ?? []);

  const raw: { text: string; page: number }[] = [];
  for (const p of clean) {
    for (const seg of joinLines(p.lines, knownWords)) {
      for (const s of splitSentences(seg)) if (goodSentence(s)) raw.push({ text: s, page: p.page });
    }
  }
  // drop exact duplicates (repeated bullets across slides)
  const seenText = new Set<string>();
  const uniq = raw.filter((s) => {
    const k = s.text.toLowerCase();
    if (seenText.has(k)) return false;
    seenText.add(k);
    return true;
  });

  const titles = clean.map((p) => p.title).filter((t): t is string => !!t);
  const terms = extractTerms(uniq, titles);

  const sentences: Sentence[] = uniq.map((s, id) => ({ id, text: s.text, page: s.page, hits: findHits(s.text, terms) }));

  // mid-sentence casing per term
  terms.forEach((t, i) => {
    const forms = new Map<string, number>();
    for (const s of sentences)
      for (const h of s.hits) if (h.term === i && h.start > 0) {
        const f = s.text.slice(h.start, h.end);
        forms.set(f, (forms.get(f) ?? 0) + 1);
      }
    const best = [...forms.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
    if (best) t.midText = best[0];
  });

  // attach definitions
  for (const s of sentences) {
    const def = findDefinition(s.text);
    if (!def) continue;
    const ti = terms.findIndex((t) => t.key === def[0].toLowerCase());
    if (ti >= 0 && terms[ti]!.defSentence === undefined) {
      terms[ti]!.defSentence = s.id;
      terms[ti]!.definition = def[1];
    }
  }

  return {
    version: 1,
    id: opts.id,
    name: opts.name,
    createdAt: opts.createdAt,
    pageCount: pages.length,
    terms,
    sentences,
    levels: buildLevels(clean, sentences),
  };
}

/** Group consecutive pages into levels of roughly equal playable content. */
export function buildLevels(clean: CleanPage[], sentences: Sentence[], minPerLevel = 8): Level[] {
  const playable = sentences.filter((s) => s.hits.length > 0);
  if (playable.length === 0) return [];
  const target = Math.max(minPerLevel, Math.ceil(playable.length / 10)); // at most ~10 levels
  const levels: Level[] = [];
  let cur: { from: number; to: number; ids: number[] } | null = null;
  for (const p of clean) {
    const ids = playable.filter((s) => s.page === p.page).map((s) => s.id);
    if (!cur) cur = { from: p.page, to: p.page, ids: [] };
    cur.to = p.page;
    cur.ids.push(...ids);
    if (cur.ids.length >= target) {
      levels.push(toLevel(cur, clean, levels.length));
      cur = null;
    }
  }
  if (cur && cur.ids.length > 0) {
    const last = levels[levels.length - 1];
    if (last && cur.ids.length < minPerLevel / 2) {
      last.pages[1] = cur.to;
      last.sentenceIds.push(...cur.ids);
    } else levels.push(toLevel(cur, clean, levels.length));
  }
  return levels;
}

function toLevel(c: { from: number; to: number; ids: number[] }, clean: CleanPage[], index: number): Level {
  const title = clean.slice(c.from - 1, c.to).find((p) => p.title)?.title ?? `Part ${index + 1}`;
  return { title, pages: [c.from, c.to], sentenceIds: c.ids };
}
