import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../ui/icons';
import {
  FIGHTS_PER_LEVEL,
  HEARTS,
  fightKind,
  fightStep,
  makeEnemy,
  newFight,
  stars as starsFor,
  type FightState,
} from '../engine/battle';
import type { StepResult } from '../engine/scoring';
import { freshSeed } from '../lib/rng';
import { genFromSlot, levelTermSet, makeDeck, type PdfProblem } from '../topics/pdf/generate';
import type { Course } from '../topics/pdf/types';
import { Mascot, type Mood } from '../ui/art/Mascot';
import { Monster, type MonsterAnim } from '../ui/art/Monster';
import { Feedback, type FeedbackState } from '../ui/Feedback';

type Props = {
  course: Course;
  level: number;
  fight: number;
  hard: boolean;
  flagged: readonly number[];
  paused: boolean;
  onStep: (correct: boolean, ctx: { mode: string; label: string }) => StepResult;
  onMilestone: (x: number, y: number, streak: number) => void;
  onWin: (stars: number) => void;
  onFlag: (sentenceId: number) => void;
  onNext: () => void;
  onExit: () => void;
  onResume: () => void;
};

const AUTO_NEXT_MS = 800;

export function Fight(props: Props) {
  const { course, level, fight, hard, flagged, paused, onStep, onMilestone, onWin, onFlag, onNext, onExit, onResume } = props;
  const [seed, setSeed] = useState(freshSeed);
  const kind = fightKind(fight);
  const levelTerms = useMemo(() => [...levelTermSet(course, level)].map((i) => course.terms[i]!.text), [course, level]);
  const enemy = useMemo(() => makeEnemy(seed, level, kind, levelTerms), [seed, level, kind, levelTerms]);
  // The deck ignores sentences flagged *before* this fight; flags during the fight just skip ahead.
  const flaggedAtStart = useMemo(() => new Set(flagged), [seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const deck = useMemo(() => makeDeck(course, level, seed ^ 0x5bd1e995, flaggedAtStart), [course, level, seed, flaggedAtStart]);

  const [idx, setIdx] = useState(0);
  const [skipped, setSkipped] = useState<Set<number>>(new Set());
  const [state, setState] = useState<FightState>(() => newFight(enemy, hard));
  const [results, setResults] = useState<boolean[]>([]);
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [anim, setAnim] = useState<{ a: MonsterAnim; k: number }>({ a: 'idle', k: 0 });
  const [mood, setMood] = useState<{ m: Mood; k: number }>({ m: 'idle', k: 0 });
  const [floats, setFloats] = useState<{ id: number; text: string; cls: string }[]>([]);
  const [overlay, setOverlay] = useState<'won' | 'lost' | null>(null);
  const keyRef = useRef(0);
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const problem: PdfProblem | null = useMemo(() => {
    if (deck.length === 0) return null;
    // skip slots flagged during this fight
    for (let j = 0; j < deck.length; j++) {
      const slot = deck[(idx + j) % deck.length]!;
      const sid = slot.kind === 'cloze' ? slot.sentence : course.terms[slot.term]!.defSentence!;
      if (!skipped.has(sid)) return genFromSlot(course, level, slot, (seed + idx * 7919) >>> 0);
    }
    return null;
  }, [deck, idx, skipped, course, level, seed]);

  const current = results.length;
  const done = !!problem && current >= problem.steps.length;
  const step = problem?.steps[current];

  const restart = () => {
    const s = freshSeed();
    setSeed(s);
    setIdx(0);
    setResults([]);
    setFeedback(null);
    setOverlay(null);
    setAnim({ a: 'idle', k: ++keyRef.current });
    setSkipped(new Set());
    setState(newFight(makeEnemy(s, level, kind, levelTerms), hard));
  };

  // A new fight (next fight / level) resets everything.
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    restart();
  }, [level, fight]); // eslint-disable-line react-hooks/exhaustive-deps

  const nextProblem = useCallback(() => {
    setIdx((i) => i + 1);
    setResults([]);
    setFeedback((f) => (f?.kind === 'wrong' ? null : f));
  }, []);

  const padRef = useRef<HTMLDivElement>(null);
  const enemyRef = useRef<HTMLDivElement>(null);

  const answer = useCallback(
    (choice: string) => {
      if (!problem || !step || done || paused || state.result) return;
      const correct = choice === step.answer;
      const r = onStep(correct, { mode: 'pdf', label: step.label });
      const out = fightStep(state, correct, r.multiplier, r.gained);
      const key = ++keyRef.current;
      setState(out.state);
      const newResults = [...results, correct];
      setResults(newResults);

      if (correct) {
        setFeedback({ kind: 'correct', gained: r.gained, multiplier: r.multiplier, streak: r.streak, key });
        setAnim({ a: out.state.result === 'won' ? 'defeated' : 'hit', k: key });
        setMood({ m: r.milestone ? 'cheer' : 'happy', k: key });
        addFloat(key, `−${out.damage}`, r.multiplier > 1 ? 'dmg crit' : 'dmg');
        if (r.milestone) {
          const rect = enemyRef.current?.getBoundingClientRect();
          onMilestone(rect ? rect.left + rect.width / 2 : innerWidth / 2, rect ? rect.top + rect.height / 2 : 200, r.streak);
        }
      } else {
        setFeedback({ kind: 'wrong', answer: step.answer, label: step.label, explain: step.explain, key });
        setAnim({ a: out.heartLost ? 'attack' : 'block', k: key });
        setMood({ m: 'oops', k: key });
        if (out.heartLost) addFloat(key, '−♥', 'heart');
      }

      if (out.state.result === 'won') {
        onWin(starsFor(out.state));
        later(() => setOverlay('won'), 900);
      } else if (out.state.result === 'lost') {
        later(() => setOverlay('lost'), 700);
      } else if (newResults.length === problem.steps.length && correct) {
        later(nextProblem, AUTO_NEXT_MS);
      }
      later(() => setAnim((a) => (a.k === key && a.a !== 'defeated' ? { a: 'idle', k: key } : a)), 650);
      later(() => setMood((m) => (m.k === key ? { m: 'idle', k: key } : m)), 1500);
    },
    [problem, step, done, paused, state, results, onStep, onMilestone, onWin, nextProblem],
  );

  function addFloat(id: number, text: string, cls: string) {
    setFloats((f) => [...f.slice(-3), { id, text, cls }]);
    later(() => setFloats((f) => f.filter((x) => x.id !== id)), 1000);
  }

  const flag = () => {
    if (!problem) return;
    onFlag(problem.render.sentenceId);
    setSkipped((s) => new Set(s).add(problem.render.sentenceId));
    setResults([]);
    setFeedback(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || overlay) return;
      const n = Number(e.key);
      if (step && !done && n >= 1 && n <= step.choices.length) {
        e.preventDefault();
        answer(step.choices[n - 1]!);
      } else if (done && !state.result && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        nextProblem();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [answer, nextProblem, step, done, overlay, state.result]);

  const lv = course.levels[level]!;
  const hpFrac = state.enemyHp / state.maxHp;
  const isLastLevel = level >= course.levels.length - 1;

  if (!problem) {
    return (
      <section className="fight">
        <button className="link-btn" onClick={onExit}>
          ← Map
        </button>
        <div className="card">
          <p>This level has no questions left (they may all be flagged as unfair). Try another level.</p>
        </div>
      </section>
    );
  }

  return (
    <section className={`fight ${kind === 'boss' ? 'is-boss' : ''}`} aria-labelledby="fight-h">
      <div className="play-head">
        <button className="link-btn" onClick={onExit}>
          ← Map
        </button>
        <span className="fight-where">
          Level {level + 1}: {lv.title} · {kind === 'boss' ? 'Boss' : `Fight ${fight + 1}/${FIGHTS_PER_LEVEL}`}
        </span>
      </div>

      <div className="arena card" ref={enemyRef}>
        <div className="enemy-info">
          <h1 id="fight-h" className="enemy-name">
            {kind === 'boss' && <span className="boss-tag">BOSS</span>} {enemy.name}
          </h1>
          <div
            className="hpbar"
            role="progressbar"
            aria-label={`${enemy.name} health`}
            aria-valuemin={0}
            aria-valuemax={state.maxHp}
            aria-valuenow={state.enemyHp}
          >
            <span style={{ transform: `scaleX(${hpFrac})` }} className={hpFrac < 0.3 ? 'low' : ''} />
            <b className="mono">
              {state.enemyHp} / {state.maxHp}
            </b>
          </div>
          {state.hearts !== null && (
            <div className="hearts" aria-label={`${state.hearts} of ${HEARTS} hearts left`}>
              {Array.from({ length: HEARTS }, (_, i) => (
                <span key={i} className={i < state.hearts! ? 'heart on' : 'heart'} aria-hidden="true">
                  <Icon name="heart" size={22} />
                </span>
              ))}
            </div>
          )}
          <p className="taunt">“{enemy.taunt}”</p>
        </div>
        <div className="enemy-stage">
          <Monster look={enemy.look} anim={anim.a} animKey={anim.k} size={kind === 'boss' ? 168 : 140} label={enemy.name} />
          <div className="enemy-floats" aria-hidden="true">
            {floats.map((f) => (
              <span key={f.id} className={`float-dmg ${f.cls}`}>
                {f.text}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="question card">
        <div className="q-meta">
          <span className="page-tag">p. {problem.render.page}</span>
          <span>{problem.prompt}</span>
        </div>
        {problem.render.kind === 'cloze' ? (
          <p className="cloze">
            {problem.render.parts.map((p, i) =>
              'text' in p ? (
                <span key={i}>{p.text}</span>
              ) : p.blank < results.length ? (
                <span key={i} className={`blank filled ${results[p.blank] ? 'good' : 'bad'}`}>
                  {problem.steps[p.blank]!.answer}
                  <span className="result-icon" aria-label={results[p.blank] ? 'correct' : 'wrong'}>
                    {results[p.blank] ? ' ✓' : ' ✗'}
                  </span>
                </span>
              ) : (
                <span key={i} className={`blank ${p.blank === current ? 'cur' : ''}`} aria-label={`blank ${p.blank + 1}`}>
                  {p.blank === current ? '?' : ' '}
                </span>
              ),
            )}
          </p>
        ) : (
          <blockquote className="define-clue">“{problem.render.clue}”</blockquote>
        )}
        <button className="link-btn unfair" onClick={flag}>
          Unfair question? Remove it
        </button>
      </div>

      <div className="play-bottom" ref={padRef}>
        <div className="fb-row">
          <Mascot mood={paused ? 'sleep' : mood.m} moodKey={mood.k} size={60} className="play-mascot" />
          <Feedback state={feedback} />
        </div>
        {done && !state.result ? (
          <div className="done-bar">
            <span>{results.every(Boolean) ? '✓ Nice hit!' : 'Blocked! Read the quote, then keep going.'}</span>
            <button className="btn btn-primary btn-big" onClick={nextProblem} autoFocus>
              Next <span aria-hidden="true">▸</span>
            </button>
          </div>
        ) : (
          step && (
            <div className="choices" role="group" aria-label={`Choices for ${step.label}`} key={`${problem.id}-${current}`}>
              {step.choices.map((c, i) => (
                <button key={c} className="choice-btn" onClick={() => answer(c)} disabled={paused || !!state.result}>
                  <span className="choice-num" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span className="choice-text">{c}</span>
                </button>
              ))}
            </div>
          )
        )}
      </div>

      {overlay === 'won' && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="win-h">
          <div className="overlay-card">
            <Mascot mood="cheer" size={100} />
            <h2 id="win-h">{kind === 'boss' ? 'Level cleared!' : 'Enemy defeated!'}</h2>
            <p>
              You beat the <strong>{enemy.name}</strong>.
            </p>
            <div className="stars-big" aria-label={`${starsFor(state)} of 3 stars`}>
              {[0, 1, 2].map((i) => (
                <span key={i} className={i < starsFor(state) ? 'star on' : 'star'} style={{ animationDelay: `${0.15 * i}s` }} aria-hidden="true">
                  <Icon name="star" size={40} />
                </span>
              ))}
            </div>
            <p className="fine">
              {state.correct}/{state.steps} steps right · +{state.xp} XP
            </p>
            {!(kind === 'boss' && isLastLevel) && (
              <button className="btn btn-primary btn-big" onClick={onNext} autoFocus>
                {kind === 'boss' ? 'Next level ▸' : 'Next fight ▸'}
              </button>
            )}
            {kind === 'boss' && isLastLevel && <p>That was the final boss of this class.</p>}
            <button className="link-btn" onClick={onExit}>
              Back to map
            </button>
          </div>
        </div>
      )}
      {overlay === 'lost' && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="lost-h">
          <div className="overlay-card">
            <Mascot mood="oops" size={100} />
            <h2 id="lost-h">Out of hearts</h2>
            <p>Hard mode got you this time. The next try has new questions and a new enemy.</p>
            <button className="btn btn-primary btn-big" onClick={restart} autoFocus>
              Try again
            </button>
            <button className="link-btn" onClick={onExit}>
              Back to map
            </button>
          </div>
        </div>
      )}
      {paused && (
        <div className="paused-overlay" role="dialog" aria-modal="true" aria-label="Paused">
          <div className="paused-card">
            <Mascot mood="sleep" size={96} />
            <p>Block paused.</p>
            <button className="btn btn-primary btn-big" onClick={onResume} autoFocus>
              ▶ Resume
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
