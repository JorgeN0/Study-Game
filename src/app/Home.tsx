import { ACHIEVEMENTS } from '../engine/achievements';
import type { Progress } from '../engine/progress';
import { rankFor } from '../engine/scoring';
import type { Mode } from '../topics/flipflops/generate';
import { FF_TYPES, type FFType } from '../topics/flipflops/solve';
import type { Difficulty } from '../topics/types';
import { Mascot } from '../ui/art/Mascot';
import { AchievementArt, ModeArt, RankBadge } from '../ui/art/doodles';
import { Classes } from './Classes';
import { DIFF_INFO, MODE_INFO, type Settings } from './state';

function greeting(now: Date): string {
  const h = now.getHours();
  if (h < 5) return 'Late-night session!';
  if (h < 12) return 'Good morning!';
  if (h < 18) return 'Good afternoon!';
  return 'Evening session!';
}

type Props = {
  progress: Progress;
  settings: Settings;
  blockRunning: boolean;
  onChange: (patch: Partial<Settings>) => void;
  onPlay: (mode: Mode) => void;
  onStartBlock: () => void;
  onOpenClass: (id: string) => void;
};

export function Home({ progress, settings, blockRunning, onChange, onPlay, onStartBlock, onOpenClass }: Props) {
  const rank = rankFor(progress.totalXp);
  const acc = progress.stepsTotal ? Math.round((100 * progress.stepsCorrect) / progress.stepsTotal) : null;

  const toggleType = (t: FFType) => {
    const has = settings.types.includes(t);
    const next = has ? settings.types.filter((x) => x !== t) : FF_TYPES.filter((x) => x === t || settings.types.includes(x));
    if (next.length > 0) onChange({ types: next });
  };

  return (
    <div className="home">
      <section className="hero">
        <Mascot mood="wave" size={104} label="Bit, your study buddy, waving" />
        <div className="hero-text">
          <h1>{greeting(new Date())}</h1>
          <p>Short blocks, quick wins. Every right step scores. Let's flip some bits.</p>
        </div>
      </section>

      <section className="card rank-card" aria-label="Your rank">
        <div className="rank-top">
          <div className="rank-id">
            <RankBadge index={rank.index} size={58} />
            <div>
              <div className="eyebrow">Rank</div>
              <div className="rank-name">{rank.name}</div>
            </div>
          </div>
          <div className="rank-xp">
            <span className="mono">{progress.totalXp.toLocaleString()}</span> XP
          </div>
        </div>
        <div className="xpbar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(rank.progress * 100)} aria-label="Progress to next rank">
          <span style={{ transform: `scaleX(${rank.progress})` }} />
        </div>
        <div className="rank-next">
          {rank.next ? `${(rank.next.xp - progress.totalXp).toLocaleString()} XP to ${rank.next.name}` : 'Top rank reached'}
        </div>
        <dl className="stats">
          <div>
            <dt>Best streak</dt>
            <dd>{progress.bestStreak}</dd>
          </div>
          <div>
            <dt>Accuracy</dt>
            <dd>{acc === null ? '—' : `${acc}%`}</dd>
          </div>
          <div>
            <dt>Blocks</dt>
            <dd>{progress.blocksCompleted}</dd>
          </div>
        </dl>
      </section>

      {!blockRunning && (
        <section className="card block-cta">
          <div>
            <h2>20-minute block</h2>
            <p>Focus for 20, then a 5-minute break. Every 3rd block earns a 15-minute break.</p>
          </div>
          <button className="btn btn-primary btn-big" onClick={onStartBlock}>
            ▶ Start block
          </button>
        </section>
      )}

      <Classes onOpen={onOpenClass} />

      <section aria-labelledby="flipflops-h">
        <h2 id="flipflops-h" className="section-h">
          CSCE 211 · Flip-Flops
        </h2>

        <div className="options">
          <fieldset className="chips">
            <legend>Flip-flop types</legend>
            {FF_TYPES.map((t) => (
              <label key={t} className={`chip ${settings.types.includes(t) ? 'on' : ''}`}>
                <input type="checkbox" checked={settings.types.includes(t)} onChange={() => toggleType(t)} />
                <span aria-hidden="true">{settings.types.includes(t) ? '✓ ' : ''}</span>
                {t}
              </label>
            ))}
          </fieldset>

          <fieldset className="segmented">
            <legend>Difficulty</legend>
            {(Object.keys(DIFF_INFO) as Difficulty[]).map((d) => (
              <label key={d} className={`seg ${settings.difficulty === d ? 'on' : ''}`} title={DIFF_INFO[d].blurb}>
                <input type="radio" name="difficulty" checked={settings.difficulty === d} onChange={() => onChange({ difficulty: d })} />
                {DIFF_INFO[d].name}
              </label>
            ))}
          </fieldset>
          <p className="option-note">{DIFF_INFO[settings.difficulty].blurb}</p>
        </div>

        <div className="modes">
          {(Object.keys(MODE_INFO) as Mode[]).map((m) => (
            <button key={m} className={`mode-card ${settings.mode === m ? 'last' : ''}`} onClick={() => onPlay(m)}>
              <span className="mode-icon">
                <ModeArt mode={m} />
              </span>
              <span className="mode-name">{MODE_INFO[m].name}</span>
              <span className="mode-blurb">{MODE_INFO[m].blurb}</span>
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="ach-h">
        <h2 id="ach-h" className="section-h">
          Achievements
        </h2>
        <ul className="achievements">
          {ACHIEVEMENTS.map((a) => {
            const got = a.id in progress.achievements;
            return (
              <li key={a.id} className={got ? 'got' : ''}>
                <span className="ach-icon">
                  <AchievementArt id={a.id} got={got} />
                </span>
                <span>
                  <strong>{a.name}</strong>
                  <span className="ach-desc">
                    {a.description}
                    {got ? ' Unlocked.' : ''}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
