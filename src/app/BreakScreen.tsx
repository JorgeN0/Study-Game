import { Mascot } from '../ui/art/Mascot';
import { Icon } from '../ui/icons';
import { formatMs, isPaused, remainingMs, type TimerState } from '../engine/timer';

type BreakProps = { timer: Extract<TimerState, { phase: 'break' }>; now: number; onSkip: () => void; onPause: () => void; onResume: () => void };

const IDEAS = [
  'Stand up and stretch your arms over your head.',
  'Walk to another room and back.',
  'Drink a glass of water.',
  'Look out a window at something far away.',
  'Do 10 squats or a slow lap around the house.',
];

export function BreakScreen({ timer, now, onSkip, onPause, onResume }: BreakProps) {
  const left = remainingMs(timer.cd, now);
  const paused = isPaused(timer);
  const idea = IDEAS[Math.floor(timer.cd.durationMs / 1000 + (timer.cd.runningSince ?? 0) / 1000) % IDEAS.length];
  return (
    <div className="overlay break" role="dialog" aria-modal="true" aria-labelledby="break-h">
      <div className="overlay-card">
        <Mascot mood={paused ? 'sleep' : 'stretch'} size={120} />
        <h2 id="break-h">{timer.long ? 'Long break' : 'Break time'}</h2>
        <div className="break-clock mono" role="timer" aria-label={`${formatMs(left)} left`}>
          {formatMs(left)}
        </div>
        <ul className="break-tips">
          <li>Stand up and move. {idea}</li>
          <li>Stay off your phone. It keeps the break restful, so the next block is easier.</li>
        </ul>
        <div className="row-btns">
          <button className="btn" onClick={paused ? onResume : onPause}>
            {paused ? <><Icon name="play" size={16} /> Resume</> : <><Icon name="pause" size={16} /> Pause</>}
          </button>
          <button className="btn" onClick={onSkip}>
            ⏭ Skip break
          </button>
        </div>
      </div>
    </div>
  );
}

export function BreakOver({ onStart, onDismiss }: { onStart: () => void; onDismiss: () => void }) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="bo-h">
      <div className="overlay-card">
        <Mascot mood="wave" size={110} />
        <h2 id="bo-h">Break's over</h2>
        <p>Ready for the next 20 minutes?</p>
        <button className="btn btn-primary btn-big" onClick={onStart} autoFocus>
          ▶ Start next block
        </button>
        <button className="link-btn" onClick={onDismiss}>
          Not yet
        </button>
      </div>
    </div>
  );
}
