import { ACHIEVEMENTS } from '../engine/achievements';
import type { Progress } from '../engine/progress';
import { rankFor } from '../engine/scoring';
import { Icon } from '../ui/icons';
import { Mascot } from '../ui/art/Mascot';
import { AchievementArt, RankBadge } from '../ui/art/doodles';
import { finalLabel } from './Cabinet';
import { Classes } from './Classes';
import { CABINETS, modesOf, type CabinetId } from './modes';

function greeting(now: Date): string {
  const h = now.getHours();
  if (h < 5) return 'Late-night session!';
  if (h < 12) return 'Good morning!';
  if (h < 18) return 'Good afternoon!';
  return 'Evening session!';
}

type Props = {
  progress: Progress;
  blockRunning: boolean;
  onOpenCabinet: (id: CabinetId) => void;
  onStartBlock: () => void;
  onOpenClass: (id: string) => void;
};

export function Home({ progress, blockRunning, onOpenCabinet, onStartBlock, onOpenClass }: Props) {
  const rank = rankFor(progress.totalXp);
  const acc = progress.stepsTotal ? Math.round((100 * progress.stepsCorrect) / progress.stepsTotal) : null;

  return (
    <div className="home">
      <section className="hero">
        <Mascot mood="wave" size={104} label="Bit, your study buddy, waving" />
        <div className="hero-text">
          <h1>{greeting(new Date())}</h1>
          <p>Short blocks, quick wins. Pick a class cabinet; every right step scores.</p>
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
            <Icon name="play" size={16} /> Start block
          </button>
        </section>
      )}

      <section aria-labelledby="cab-h">
        <h2 id="cab-h" className="section-h">
          Your cabinets
        </h2>
        <div className="cabinets">
          {CABINETS.map((c) => {
            const ready = c.groups.length > 0;
            const modes = c.groups.reduce((n, g) => n + modesOf(g).length, 0);
            return (
              <button key={c.id} className={`cabinet-card ${ready ? 'ready' : 'soon'}`} onClick={() => ready && onOpenCabinet(c.id)} disabled={!ready}>
                <span className="cab-top">
                  <span className="cab-code mono">{c.code}</span>
                  <span className="final-chip">{finalLabel(c.final)}</span>
                </span>
                <span className="cab-name">{c.name}</span>
                <span className="cab-blurb">{c.blurb}</span>
                <span className="cab-foot">{ready ? `${modes} modes` : 'Coming soon'}</span>
              </button>
            );
          })}
        </div>
      </section>

      <Classes onOpen={onOpenClass} />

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
