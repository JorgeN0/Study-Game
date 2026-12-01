/** Data model for a class built from an uploaded PDF. Pure data, JSON-serializable. */

/** One text line as read from the PDF, with its font size (used to find slide titles). */
export type PdfLine = { text: string; size: number };
export type PdfPage = { lines: PdfLine[] };

/** Where a term appears inside a sentence: [start, end) character offsets. */
export type TermHit = { term: number; start: number; end: number };

export type Sentence = {
  id: number;
  text: string;
  /** 1-based page number. */
  page: number;
  hits: TermHit[];
};

export type Term = {
  /** Display form, as most often written in the PDF. */
  text: string;
  /** Most common form when it appears mid-sentence (so wrong options match the answer's casing). */
  midText?: string;
  /** Lowercase match key. */
  key: string;
  count: number;
  acronym: boolean;
  words: number;
  /** Sentence id where the PDF defines this term ("X is ...", "X: ..."), if any. */
  defSentence?: number;
  /** The definition text (the part after "is" / ":"), if found. */
  definition?: string;
};

export type Level = {
  title: string;
  /** Inclusive page range, 1-based. */
  pages: [number, number];
  sentenceIds: number[];
};

export type Course = {
  version: 1;
  id: string;
  name: string;
  createdAt: number;
  pageCount: number;
  terms: Term[];
  sentences: Sentence[];
  levels: Level[];
};
