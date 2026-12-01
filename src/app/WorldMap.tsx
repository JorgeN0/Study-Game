import { useState } from 'react';
import { FIGHTS_PER_LEVEL, fightKind, levelUnlocked, nextFight, totalStars, type CourseProgress } from '../engine/battle';
import type { Course } from '../topics/pdf/types';
import { Mascot } from '../ui/art/Mascot';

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
  const pathD = xs
    .map((x, i) => {
      const y = i * ROW + 50;
      if (i === 0) return `M ${x} ${y}`;
      const py = (i - 1) * ROW + 50;
      const px = xs[i - 1]!;
      return `C ${px} ${py + ROW * 0.55}, ${x} ${y - ROW * 0.55}, ${x} ${y}`;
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
              ✎
            </button>
          </h1>
          <p className="fine">
            {course.pageCount} pages · {n} levels · {totalStars(progress)} / {n * FIGHTS_PER_LEVEL * 3} ★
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
                {open ? (cleared ? '✓' : i + 1) : '🔒'}
              </button>
              <span className="map-label">
                <span className="map-title">{l.title}</span>
                <span className="map-stars" aria-hidden="true">
                  {[0, 1, 2].map((f) => (
                    <span key={f} className={(st[f] ?? 0) > 0 ? 'on' : ''}>
                      ★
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
                    {fightKind(f) === 'boss' ? '👑' : '⚔️'}
                  </span>
                  <span>{fightKind(f) === 'boss' ? 'Boss' : `Fight ${f + 1}`}</span>
                  {(lp?.stars[f] ?? 0) > 0 ? (
                    <span className="fight-chip-stars" aria-label={`${lp!.stars[f]} stars`}>
                      {'★'.repeat(lp!.stars[f]!)}
                    </span>
                  ) : (
                    <span className="fight-chip-sub">{avail ? 'Play' : '🔒 Locked'}</span>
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
