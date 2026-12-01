export type FeedbackState =
  | { kind: 'correct'; gained: number; multiplier: number; streak: number; key: number }
  | { kind: 'wrong'; answer: string; label: string; explain: string; key: number }
  | null;

/** Always-visible feedback strip. Wrong answers explain why; then the game moves on. */
export function Feedback({ state }: { state: FeedbackState }) {
  return (
    <div className="feedback" aria-live="polite" aria-atomic="true">
      {state?.kind === 'correct' && (
        <div className="fb fb-good" key={state.key}>
          <span className="fb-icon" aria-hidden="true">✓</span>
          <span className="fb-title">Correct</span>
          <span className="fb-xp">+{state.gained} XP</span>
          {state.multiplier > 1 && <span className="fb-mult">×{state.multiplier}</span>}
        </div>
      )}
      {state?.kind === 'wrong' && (
        <div className="fb fb-bad" key={state.key}>
          <div className="fb-head">
            <span className="fb-icon" aria-hidden="true">✗</span>
            <span className="fb-title">
              {state.label}: the answer is <strong className="mono">{state.answer}</strong>
            </span>
          </div>
          <p className="fb-explain">{state.explain}</p>
        </div>
      )}
      {!state && <div className="fb fb-idle">Answer one step at a time. Each correct step scores.</div>}
    </div>
  );
}
