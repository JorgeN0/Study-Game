/** The topic-pack contract. Every generator returns a Problem. */
export type Step = {
  /** Short label, e.g. "Edge 3". */
  label: string;
  /** Usually ["0", "1"]. */
  choices: string[];
  answer: string;
  /** One short sentence shown when the step is answered wrong. */
  explain: string;
};

export type Problem<R = unknown> = {
  id: string;
  topic: string;
  mode: string;
  prompt: string;
  render: R;
  steps: Step[];
};

export type Difficulty = 'easy' | 'medium' | 'trap';
