import { useEffect, useRef } from 'react';
import { Mascot } from '../ui/art/Mascot';
import type { BlockStats } from './state';

type Props = { stats: BlockStats; completed: boolean; longBreak: boolean; onBreak: () => void; onSkipBreak: () => void };

export function BlockSummary({ stats, completed, longBreak, onBreak, onSkipBreak }: Props) {
  const acc = stats.stepsTotal ? Math.round((100 * stats.stepsCorrect) / stats.stepsTotal) : 0;
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => btn.current?.focus(), []);
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="sum-h">
      <div className="overlay-card">
        <Mascot mood={completed ? 'cheer' : 'idle'} size={110} />
        <h2 id="sum-h">{completed ? 'Block complete!' : 'Block ended early'}</h2>
        <dl className="summary-grid">
          <div>
            <dt>Steps correct</dt>
            <dd>{stats.stepsCorrect}</dd>
          </div>
          <div>
            <dt>Accuracy</dt>
            <dd>{stats.stepsTotal ? `${acc}%` : '—'}</dd>
          </div>
          <div>
            <dt>Best streak</dt>
            <dd>{stats.bestStreak}</dd>
          </div>
          <div>
            <dt>XP gained</dt>
            <dd>+{stats.xpGained}</dd>
          </div>
        </dl>
        <button ref={btn} className="btn btn-primary btn-big" onClick={onBreak}>
          Start {longBreak ? '15:00' : '5:00'} break
        </button>
        <button className="link-btn" onClick={onSkipBreak}>
          Skip break
        </button>
      </div>
    </div>
  );
}
