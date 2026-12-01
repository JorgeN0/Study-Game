import { useEffect, useRef } from 'react';
import { Mascot } from '../ui/art/Mascot';
import { RankBadge } from '../ui/art/doodles';

type Props = { index: number; name: string; next?: string; onClose: () => void };

/** Rare, big moment: a rank-up celebration. Dismisses on tap, key, or after a few seconds. */
export function RankUp({ index, name, next, onClose }: Props) {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    btn.current?.focus();
    const t = window.setTimeout(onClose, 5000);
    return () => window.clearTimeout(t);
  }, [onClose]);
  return (
    <div className="overlay rankup" role="dialog" aria-modal="true" aria-labelledby="ru-h" onClick={onClose}>
      <div className="overlay-card rankup-card">
        <div className="rankup-stage">
          <span className="rankup-rays" aria-hidden="true" />
          <span className="rankup-badge">
            <RankBadge index={index} size={120} />
          </span>
          <span className="rankup-mascot">
            <Mascot mood="cheer" size={72} />
          </span>
        </div>
        <p className="eyebrow">Rank up!</p>
        <h2 id="ru-h" className="rankup-name">
          {name}
        </h2>
        <p className="rankup-next">{next ? `Next stop: ${next}` : 'You reached the top rank.'}</p>
        <button ref={btn} className="btn btn-primary btn-big" onClick={onClose}>
          Keep going
        </button>
      </div>
    </div>
  );
}
