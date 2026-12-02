import { formatMs, isPaused, remainingMs, type TimerState } from '../engine/timer';
import { Icon } from './icons';

type Props = {
  timer: TimerState;
  now: number;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onSkip: () => void;
};

/** Always-visible, low-key block timer. */
export function TimerPill({ timer, now, onStart, onPause, onResume, onSkip }: Props) {
  if (timer.phase === 'idle') {
    return (
      <button className="timer-pill timer-start" onClick={onStart}>
        <Icon name="play" size={14} /> Start block
      </button>
    );
  }
  if (timer.phase === 'summary') {
    return <div className="timer-pill timer-done">Block done</div>;
  }
  const paused = isPaused(timer);
  const left = remainingMs(timer.cd, now);
  const frac = 1 - left / timer.cd.durationMs;
  const what = timer.phase === 'block' ? 'Block' : timer.long ? 'Long break' : 'Break';
  return (
    <div className={`timer-pill ${timer.phase === 'break' ? 'is-break' : ''} ${paused ? 'is-paused' : ''}`}>
      <span className="timer-bar" style={{ transform: `scaleX(${frac})` }} aria-hidden="true" />
      <span className="timer-text" role="timer" aria-label={`${what} time left ${formatMs(left)}${paused ? ', paused' : ''}`}>
        <span className="timer-what">{what}</span> <span className="mono">{formatMs(left)}</span>
      </span>
      <button className="icon-btn" onClick={paused ? onResume : onPause} aria-label={paused ? 'Resume' : 'Pause'} title={paused ? 'Resume' : 'Pause'}>
        <Icon name={paused ? 'play' : 'pause'} size={16} />
      </button>
      <button className="icon-btn" onClick={onSkip} aria-label={`Skip ${what.toLowerCase()}`} title={`Skip ${what.toLowerCase()}`}>
        ⏭
      </button>
    </div>
  );
}
