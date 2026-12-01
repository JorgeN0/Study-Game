import { useCallback, useEffect, useRef, useState } from 'react';
import type { StepResult } from '../engine/scoring';
import { freshSeed } from '../lib/rng';
import { generate, type Mode, type RuleRushRender, type TickChainRender, type WaveformRender } from '../topics/flipflops/generate';
import { EQUATIONS, FF_TYPES, type FFType } from '../topics/flipflops/solve';
import type { Difficulty, Problem } from '../topics/types';
import { Feedback, type FeedbackState } from '../ui/Feedback';
import { RuleCard } from '../ui/RuleCard';
import { StepPad } from '../ui/StepPad';
import { TickTable } from '../ui/TickTable';
import { TimingDiagram } from '../ui/TimingDiagram';
import type { Flash } from '../ui/types';
import { MODE_INFO } from './state';

type Props = {
  mode: Mode;
  difficulty: Difficulty;
  types: FFType[];
  paused: boolean;
  onStep: (correct: boolean, ctx: { mode: Mode; label: string }) => StepResult;
  onProblemDone: (problem: Problem, allCorrect: boolean) => void;
  onMilestone: (x: number, y: number, streak: number) => void;
  onResume: () => void;
  onExit: () => void;
};

const AUTO_NEXT_MS = 750;

export function Play({ mode, difficulty, types, paused, onStep, onProblemDone, onMilestone, onResume, onExit }: Props) {
  const make = useCallback(() => generate(mode, freshSeed(), difficulty, { types }), [mode, difficulty, types]);
  const [problem, setProblem] = useState<Problem>(make);
  const [results, setResults] = useState<boolean[]>([]);
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [flash, setFlash] = useState<Flash | undefined>();
  const [shake, setShake] = useState(0);
  const [count, setCount] = useState(1);
  const keyRef = useRef(0);
  const nextTimer = useRef<number | null>(null);
  const padRef = useRef<HTMLDivElement>(null);

  const current = results.length;
  const done = current >= problem.steps.length;

  // New settings → new problem (skip the first run; useState already made one).
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    setProblem(make());
    setResults([]);
    setFeedback(null);
    setFlash(undefined);
  }, [make]);

  useEffect(() => () => {
    if (nextTimer.current !== null) window.clearTimeout(nextTimer.current);
  }, []);

  const next = useCallback(() => {
    if (nextTimer.current !== null) window.clearTimeout(nextTimer.current);
    nextTimer.current = null;
    setProblem(make());
    setResults([]);
    setFlash(undefined);
    // An explanation belongs to its own problem; don't leave it under the next one.
    setFeedback((f) => (f?.kind === 'wrong' ? null : f));
    setCount((c) => c + 1);
  }, [make]);

  const answer = useCallback(
    (choice: string) => {
      if (done || paused) return;
      const step = problem.steps[current]!;
      const correct = choice === step.answer;
      const r = onStep(correct, { mode: problem.mode as Mode, label: step.label });
      const key = ++keyRef.current;
      const newResults = [...results, correct];
      setResults(newResults);
      setFlash({ index: current, correct, key });
      if (correct) {
        setFeedback({ kind: 'correct', gained: r.gained, multiplier: r.multiplier, streak: r.streak, key });
        if (r.milestone) {
          const rect = padRef.current?.getBoundingClientRect();
          onMilestone(rect ? rect.left + rect.width / 2 : window.innerWidth / 2, rect ? rect.top : window.innerHeight / 2, r.streak);
        }
      } else {
        setFeedback({ kind: 'wrong', answer: step.answer, label: step.label, explain: step.explain, key });
        setShake(key);
      }
      if (newResults.length === problem.steps.length) {
        onProblemDone(problem, newResults.every(Boolean));
        // Read-time after a wrong final step: wait for "Next". Otherwise keep moving.
        if (correct) nextTimer.current = window.setTimeout(next, AUTO_NEXT_MS);
      }
    },
    [done, paused, problem, current, results, onStep, onProblemDone, onMilestone, next],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (!done && problem.steps[current]?.choices.includes(e.key)) {
        e.preventDefault();
        answer(e.key);
      } else if (done && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [answer, next, done, problem, current]);

  const info = MODE_INFO[problem.mode as Mode];
  const step = problem.steps[current];
  const wrongCount = results.filter((r) => !r).length;

  return (
    <section className="play" aria-labelledby="play-title">
      <div className="play-head">
        <button className="link-btn" onClick={onExit}>
          ← Modes
        </button>
        <h1 id="play-title" className="play-title">
          <span aria-hidden="true">{info.icon}</span> {info.name}
          <span className="play-count">#{count}</span>
        </h1>
        <ol className="dots" aria-label={`Step ${Math.min(current + 1, problem.steps.length)} of ${problem.steps.length}`}>
          {problem.steps.map((s, i) => (
            <li key={i} className={i < results.length ? (results[i] ? 'good' : 'bad') : i === current ? 'cur' : ''} title={s.label} />
          ))}
        </ol>
      </div>

      <p className="prompt">{problem.prompt}</p>

      <div className="problem">
        {problem.mode === 'rule-rush' && (
          <RuleCard
            render={problem.render as RuleRushRender}
            result={results.length ? { value: problem.steps[0]!.answer, correct: results[0]! } : undefined}
            flash={flash}
          />
        )}
        {problem.mode === 'tick-chain' && (
          <TickTable render={problem.render as TickChainRender} steps={problem.steps} results={results} current={current} flash={flash} />
        )}
        {(problem.mode === 'waveform' || problem.mode === 'clear-boss') && (
          <TimingDiagram render={problem.render as WaveformRender} results={results} current={current} flash={flash} />
        )}
      </div>

      <div className="play-bottom" ref={padRef}>
        <Feedback state={feedback} />
        {done ? (
          <div className="done-bar">
            <span>
              {wrongCount === 0 ? '✓ Clean run!' : `${results.length - wrongCount}/${results.length} steps right`}
            </span>
            <button className="btn btn-primary btn-big" onClick={next} autoFocus>
              Next problem <span aria-hidden="true">▸</span>
            </button>
          </div>
        ) : (
          step && <StepPad label={stepQuestion(problem.mode as Mode, step.label)} choices={step.choices} onAnswer={answer} disabled={paused} shake={shake} />
        )}
      </div>

      <details className="rules-ref">
        <summary>Rules reference</summary>
        <ul>
          {FF_TYPES.map((t) => (
            <li key={t}>
              <strong>{t}</strong>: <span className="mono">{EQUATIONS[t]}</span> — {RULE_TEXT[t]}
            </li>
          ))}
          <li>
            Trailing edge: Q changes when the clock goes 1 → 0, using the inputs just before the drop.
          </li>
          <li>CLR′ / PRE′ are active low: while low, Q is forced to 0 / 1 and the clock is ignored.</li>
        </ul>
      </details>

      {paused && (
        <div className="paused-overlay" role="dialog" aria-modal="true" aria-label="Paused">
          <div className="paused-card">
            <p>Block paused</p>
            <button className="btn btn-primary btn-big" onClick={onResume} autoFocus>
              ▶ Resume
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

const RULE_TEXT: Record<FFType, string> = {
  D: 'copies D',
  T: '0 keep, 1 toggle',
  SR: '10 set, 01 reset, 00 keep',
  JK: '10 set, 01 reset, 00 keep, 11 toggle',
};

function stepQuestion(mode: Mode, label: string): string {
  if (mode === 'rule-rush') return 'q★ = ?';
  if (mode === 'tick-chain') return `${label}: q★ = ?`;
  if (label.startsWith('Edge')) return `Q after ${label.toLowerCase()} = ?`;
  return `${label}: Q = ?`;
}
