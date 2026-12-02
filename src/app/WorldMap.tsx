import { useState } from 'react';
import { FIGHTS_PER_LEVEL, fightKind, levelUnlocked, nextFight, totalStars, type CourseProgress } from '../engine/battle';
import type { Course } from '../topics/pdf/types';
import { Mascot } from '../ui/art/Mascot';
import { Icon } from '../ui/icons';

type Props = {
  course: Course;
  progress: CourseProgress;
  onPlay: (level: number, fight: number) => void;
  onHard: (hard: boolean) => void;
  onBack: () => void;
  onRename: (name: string) => void;
};

const ROW = 116;

/** A winding, hand-drawn path of levels. Each level: two fights and a boss. */
export function WorldMap({ course, progress, onPlay, onHard, onBack, onRename }: Props) {
  const n = course.levels.length;
  const frontier = (() => {
    for (let i = 0; i < n; i++) if ((progress.levels[i]?.cleared ?? 0) < FIGHTS_PER_LEVEL) return i;
    return n - 1;
  })();
  const [sel, setSel] = useState(frontier);
  const xs = course.levels.map((_, i) => [50, 76, 50, 24][i % 4]!);
  const height = n * ROW + 20;
  // A circuit-board trace: out of each pad's side, across to the next pad's
  // column, then down into its top. It never crosses a pad or a label.
  const pathD = xs
    .map((x, i) => {
      const y = i * ROW + 50;
      return i === 0 ? `M ${x} ${y}` : `H ${x} V ${y}`;
    })
    .join(' ');

  const lv = course.levels[sel]!;
  const lp = progress.levels[sel];
  const unlocked = levelUnlocked(progress, sel);

  return (
    <section className="world" aria-labelledby="world-h">
      <button className="link-btn" onClick={onBack}>
        ← Home
      </button>
      <div className="world-head">
        <div>
          <h1 id="world-h">
            {course.name}{' '}
            <button
              className="icon-btn rename-btn"
              aria-label="Rename class"
              title="Rename class"
              onClick={() => {
                const n = window.prompt('Name this class', course.name)?.trim();
                if (n) onRename(n.slice(0, 60));
              }}
            >
              <Icon name="pencil" size={18} />
            </button>
          </h1>
          <p className="fine">
            {course.pageCount} pages · {n} levels · <Icon name="star" size={14} /> {totalStars(progress)} / {n * FIGHTS_PER_LEVEL * 3}
          </p>
        </div>
        <label className="switch hard-switch" title="5 hearts per fight. Lose them all and you retry with new questions.">
          <input type="checkbox" checked={progress.hard} onChange={(e) => onHard(e.target.checked)} />
          <span>
            Hard mode <span className="fine">(hearts, can lose)</span>
          </span>
        </label>
      </div>

      <div className="map" style={{ height }}>
        <svg className="map-path" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden="true">
          <path d={pathD} vectorEffect="non-scaling-stroke" />
        </svg>
        {course.levels.map((l, i) => {
          const open = levelUnlocked(progress, i);
          const cleared = (progress.levels[i]?.cleared ?? 0) >= FIGHTS_PER_LEVEL;
          const st = progress.levels[i]?.stars ?? [];
          return (
            <div key={i} className="map-node-wrap" style={{ left: `${xs[i]}%`, top: i * ROW + 50 }}>
              {i === frontier && (
                <span className="map-mascot">
                  <Mascot mood="idle" size={52} />
                </span>
              )}
              <button
                className={`map-node ${open ? 'open' : 'locked'} ${cleared ? 'cleared' : ''} ${i === sel ? 'sel' : ''} ${i === frontier ? 'frontier' : ''}`}
                onClick={() => setSel(i)}
                aria-label={`Level ${i + 1}: ${l.title}${open ? '' : ' (locked)'}${cleared ? ' (cleared)' : ''}`}
                aria-pressed={i === sel}
              >
                {open ? cleared ? <Icon name="check" size={28} /> : String(i + 1).padStart(2, '0') : <Icon name="lock" size={24} />}
              </button>
              <span className="map-label">
                <span className="map-title">{l.title}</span>
                <span className="map-stars" aria-hidden="true">
                  {[0, 1, 2].map((f) => (
                    <span key={f} className={(st[f] ?? 0) > 0 ? 'on' : ''}>
                      <Icon name="star" size={13} />
                    </span>
                  ))}
                </span>
              </span>
            </div>
          );
        })}
      </div>

      <div className="level-panel card" aria-live="polite">
        <div className="level-panel-head">
          <div>
            <div className="eyebrow">
              Level {sel + 1} · pages {lv.pages[0]}–{lv.pages[1]}
            </div>
            <h2>{lv.title}</h2>
          </div>
        </div>
        {unlocked ? (
          <div className="fight-list">
            {Array.from({ length: FIGHTS_PER_LEVEL }, (_, f) => {
              const done = (lp?.cleared ?? 0) > f;
              const avail = f <= (lp?.cleared ?? 0);
              const isNext = f === nextFight(progress, sel);
              return (
                <button
                  key={f}
                  className={`fight-chip ${done ? 'done' : ''} ${isNext ? 'next' : ''}`}
                  disabled={!avail}
                  onClick={() => onPlay(sel, f)}
                >
                  <span className="fight-chip-icon" aria-hidden="true">
                    <Icon name={fightKind(f) === 'boss' ? 'crown' : 'sword'} size={22} />
                  </span>
                  <span>{fightKind(f) === 'boss' ? 'Boss' : `Fight ${f + 1}`}</span>
                  {(lp?.stars[f] ?? 0) > 0 ? (
                    <span className="fight-chip-stars" aria-label={`${lp!.stars[f]} stars`}>
                      {Array.from({ length: lp!.stars[f]! }, (_, k) => (
                        <Icon key={k} name="star" size={14} />
                      ))}
                    </span>
                  ) : (
                    <span className="fight-chip-sub">
                      {avail ? (
                        'Play'
                      ) : (
                        <>
                          <Icon name="lock" size={14} /> Locked
                        </>
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="fine">Beat the boss of level {sel} to unlock this one.</p>
        )}
      </div>
    </section>
  );
}
