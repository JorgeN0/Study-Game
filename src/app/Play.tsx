import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '../ui/icons';
import type { StepResult } from '../engine/scoring';
import { freshSeed } from '../lib/rng';
import type { RuleRushRender, TickChainRender, WaveformRender } from '../topics/flipflops/generate';
import type { AnalysisRender, DesignMapsRender, StateTraceRender } from '../topics/sequential/generate';
import { AnalysisView, DesignMapsView, StateTraceView } from '../ui/SeqViews';
import { EQUATIONS, FF_TYPES, type FFType } from '../topics/flipflops/solve';
import type { Difficulty, Problem } from '../topics/types';
import { Mascot, type Mood } from '../ui/art/Mascot';
import { Feedback, type FeedbackState } from '../ui/Feedback';
import { RuleCard } from '../ui/RuleCard';
import { StepPad } from '../ui/StepPad';
import { TickTable } from '../ui/TickTable';
import { TimingDiagram } from '../ui/TimingDiagram';
import type { Flash } from '../ui/types';
import { generateAny, MODE_INFO, type AnyMode, type ModeGroup } from './modes';

type Props = {
  mode: AnyMode;
  difficulty: Difficulty;
  types: FFType[];
  paused: boolean;
  onStep: (correct: boolean, ctx: { mode: string; label: string }) => StepResult;
  onProblemDone: (problem: Problem, allCorrect: boolean) => void;
  onMilestone: (x: number, y: number, streak: number) => void;
  onResume: () => void;
  onExit: () => void;
};

const AUTO_NEXT_MS = 750;

export function Play({ mode, difficulty, types, paused, onStep, onProblemDone, onMilestone, onResume, onExit }: Props) {
  const make = useCallback(() => generateAny(mode, freshSeed(), difficulty, types), [mode, difficulty, types]);
  const [problem, setProblem] = useState<Problem>(make);
  const [results, setResults] = useState<boolean[]>([]);
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [flash, setFlash] = useState<Flash | undefined>();
  const [shake, setShake] = useState(0);
  const [count, setCount] = useState(1);
  const keyRef = useRef(0);
  const nextTimer = useRef<number | null>(null);
  const padRef = useRef<HTMLDivElement>(null);
  const [mood, setMood] = useState<{ mood: Mood; key: number }>({ mood: 'idle', key: 0 });
  const moodTimer = useRef<number | null>(null);
  const [floats, setFloats] = useState<{ id: number; text: string; left: number }[]>([]);

  /** Bit reacts, then settles back to idle. */
  const react = useCallback((m: Mood, key: number, ms = 1500) => {
    setMood({ mood: m, key });
    if (moodTimer.current !== null) window.clearTimeout(moodTimer.current);
    moodTimer.current = window.setTimeout(() => setMood({ mood: 'idle', key }), ms);
  }, []);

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
    if (moodTimer.current !== null) window.clearTimeout(moodTimer.current);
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
      const r = onStep(correct, { mode: problem.mode, label: step.label });
      const key = ++keyRef.current;
      const newResults = [...results, correct];
      setResults(newResults);
      setFlash({ index: current, correct, key });
      if (correct) {
        setFeedback({ kind: 'correct', gained: r.gained, multiplier: r.multiplier, streak: r.streak, key });
        react(r.milestone ? 'cheer' : 'happy', key, r.milestone ? 2200 : 1200);
        // "+XP" floats up from the button that was tapped
        const idx = Math.max(0, step.choices.indexOf(choice));
        setFloats((fs) => [...fs.slice(-4), { id: key, text: `+${r.gained}`, left: ((idx + 0.5) / step.choices.length) * 100 }]);
        window.setTimeout(() => setFloats((fs) => fs.filter((f) => f.id !== key)), 1000);
        if (r.milestone) {
          const rect = padRef.current?.getBoundingClientRect();
          onMilestone(rect ? rect.left + rect.width / 2 : window.innerWidth / 2, rect ? rect.top : window.innerHeight / 2, r.streak);
        }
      } else {
        setFeedback({ kind: 'wrong', answer: step.answer, label: step.label, explain: step.explain, key });
        setShake(key);
        react('oops', key, 2000);
      }
      if (newResults.length === problem.steps.length) {
        onProblemDone(problem, newResults.every(Boolean));
        // Read-time after a wrong final step: wait for "Next". Otherwise keep moving.
        if (correct) nextTimer.current = window.setTimeout(next, AUTO_NEXT_MS);
      }
    },
    [done, paused, problem, current, results, onStep, onProblemDone, onMilestone, next, react],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      // Keys pick a choice case-insensitively ("a" answers state A, "x" answers X).
      const hit = done ? undefined : problem.steps[current]?.choices.find((c) => c.toLowerCase() === e.key.toLowerCase());
      if (hit !== undefined) {
        e.preventDefault();
        answer(hit);
      } else if (done && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [answer, next, done, problem, current]);

  const info = MODE_INFO[problem.mode as AnyMode];
  const step = problem.steps[current];
  const wrongCount = results.filter((r) => !r).length;

  return (
    <section className="play" aria-labelledby="play-title">
      <div className="play-head">
        <button className="link-btn" onClick={onExit}>
          ← Modes
        </button>
        <h1 id="play-title" className="play-title">
          <Icon name={info.icon} size={18} /> {info.name}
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
        {problem.mode === 'state-trace' && (
          <StateTraceView render={problem.render as StateTraceRender} steps={problem.steps} results={results} current={current} flash={flash} />
        )}
        {problem.mode === 'design-maps' && (
          <DesignMapsView render={problem.render as DesignMapsRender} steps={problem.steps} results={results} current={current} flash={flash} />
        )}
        {problem.mode === 'analysis' && (
          <AnalysisView render={problem.render as AnalysisRender} steps={problem.steps} results={results} current={current} flash={flash} />
        )}
      </div>

      <div className="play-bottom" ref={padRef}>
        <div className="floats" aria-hidden="true">
          {floats.map((f) => (
            <span key={f.id} className="float-xp" style={{ left: `${f.left}%` }}>
              {f.text}
            </span>
          ))}
        </div>
        <div className="fb-row">
          <Mascot mood={paused ? 'sleep' : mood.mood} moodKey={mood.key} size={64} className="play-mascot" />
          <Feedback state={feedback} />
        </div>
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
          step && <StepPad label={stepQuestion(problem.mode, step.label)} choices={step.choices} onAnswer={answer} disabled={paused} shake={shake} />
        )}
      </div>

      <RulesRef group={info.group} mode={problem.mode} />

      {paused && (
        <div className="paused-overlay" role="dialog" aria-modal="true" aria-label="Paused">
          <div className="paused-card">
            <Mascot mood="sleep" size={96} />
            <p>Block paused. Bit is napping.</p>
            <button className="btn btn-primary btn-big" onClick={onResume} autoFocus>
              <Icon name="play" size={16} /> Resume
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

function stepQuestion(mode: string, label: string): string {
  if (mode === 'rule-rush') return 'q★ = ?';
  if (mode === 'tick-chain') return `${label}: q★ = ?`;
  if (mode === 'state-trace' || mode === 'design-maps' || mode === 'analysis') return `${label} = ?`;
  if (label.startsWith('Edge')) return `Q after ${label.toLowerCase()} = ?`;
  return `${label}: Q = ?`;
}

/** Collapsible rules for the current mode: the reference a student would have on a summary sheet. */
function RulesRef({ group, mode }: { group: ModeGroup; mode: string }) {
  return (
    <details className="rules-ref">
      <summary>Rules reference</summary>
      {mode === 'state-trace' ? (
        <ul>
          <li>Read the row of the present state. The next state comes from the column for this x.</li>
          <li>Moore: z depends only on the state, so it's known even after the last input.</li>
          <li>Mealy: z depends on the state and x; past the last input it can't be known.</li>
        </ul>
      ) : mode === 'design-maps' ? (
        <table className="seq-table excite-ref">
          <thead>
            <tr>
              <th scope="col">q→q★</th>
              <th scope="col">D</th>
              <th scope="col">T</th>
              <th scope="col">S R</th>
              <th scope="col">J K</th>
            </tr>
          </thead>
          <tbody>
            {[
              ['0→0', '0', '0', '0 X', '0 X'],
              ['0→1', '1', '1', '1 0', '1 X'],
              ['1→0', '0', '1', '0 1', 'X 1'],
              ['1→1', '1', '0', 'X 0', 'X 0'],
            ].map((r) => (
              <tr key={r[0]}>
                {r.map((c, i) => (
                  <td key={i} className="mono">
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <ul>
          {FF_TYPES.map((t) => (
            <li key={t}>
              <strong>{t}</strong>: <span className="mono">{EQUATIONS[t]}</span> — {RULE_TEXT[t]}
            </li>
          ))}
          {group === 'flipflops' ? (
            <>
              <li>Trailing edge: Q changes when the clock goes 1 → 0, using the inputs just before the drop.</li>
              <li>CLR′ / PRE′ are active low: while low, Q is forced to 0 / 1 and the clock is ignored.</li>
            </>
          ) : (
            <li>Evaluate each input equation with the row's present values, then apply the flip-flop's rule.</li>
          )}
        </ul>
      )}
    </details>
  );
}
