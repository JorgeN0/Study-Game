import { FF_TYPES, type FFType } from '../topics/flipflops/solve';
import type { Difficulty } from '../topics/types';
import { ModeArt } from '../ui/art/doodles';
import { CABINETS, daysUntil, GROUPS, MODE_INFO, modesOf, type AnyMode, type CabinetId } from './modes';
import { DIFF_INFO, type Settings } from './state';

type Props = {
  id: CabinetId;
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  onPlay: (mode: AnyMode) => void;
  onBack: () => void;
};

export function finalLabel(date: string, now = new Date()): string {
  const d = daysUntil(date, now);
  if (d < 0) return 'Final done';
  if (d === 0) return 'Final today';
  if (d === 1) return 'Final tomorrow';
  return `Final in ${d} days`;
}

/** One class's cabinet: its options and every mode it offers, grouped by topic pack. */
export function CabinetScreen({ id, settings, onChange, onPlay, onBack }: Props) {
  const cab = CABINETS.find((c) => c.id === id)!;

  const toggleType = (t: FFType) => {
    const has = settings.types.includes(t);
    const next = has ? settings.types.filter((x) => x !== t) : FF_TYPES.filter((x) => x === t || settings.types.includes(x));
    if (next.length > 0) onChange({ types: next });
  };

  return (
    <div className="cabinet">
      <button className="link-btn" onClick={onBack}>
        ← Arcade
      </button>
      <header className="cabinet-head">
        <div>
          <div className="eyebrow">{cab.code}</div>
          <h1>{cab.name}</h1>
        </div>
        <span className="final-chip">{finalLabel(cab.final)}</span>
      </header>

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
            <label key={d} className={`seg ${settings.difficulty === d ? 'on' : ''}`}>
              <input type="radio" name="difficulty" checked={settings.difficulty === d} onChange={() => onChange({ difficulty: d })} />
              {DIFF_INFO[d].name}
            </label>
          ))}
        </fieldset>
        <ul className="option-note">
          {cab.groups.map((g) => (
            <li key={g}>
              <strong>{GROUPS[g].title}:</strong> {GROUPS[g].diff[settings.difficulty]}
            </li>
          ))}
        </ul>
      </div>

      {cab.groups.map((g) => (
        <section key={g} aria-labelledby={`grp-${g}`}>
          <h2 id={`grp-${g}`} className="section-h">
            {GROUPS[g].title}
          </h2>
          <div className="modes">
            {modesOf(g).map((m) => (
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
      ))}
    </div>
  );
}
