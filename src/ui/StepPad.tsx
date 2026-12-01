type Props = {
  label: string;
  choices: string[];
  disabled?: boolean;
  onAnswer: (choice: string) => void;
  shake?: number;
};

/** Big thumb-reachable answer buttons. Keys 0/1 are handled by the Play screen. */
export function StepPad({ label, choices, disabled, onAnswer, shake }: Props) {
  return (
    <div className={`steppad ${shake ? 'shake' : ''}`} key={shake} role="group" aria-label={`Answer for ${label}`}>
      <div className="steppad-label">
        <span className="steppad-q">{label}</span>
        <span className="steppad-hint">tap or press {choices.join(' / ')}</span>
      </div>
      <div className="steppad-buttons">
        {choices.map((c) => (
          <button key={c} className="pad-btn" disabled={disabled} onClick={() => onAnswer(c)} aria-keyshortcuts={c}>
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}
