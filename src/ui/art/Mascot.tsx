/**
 * "Bit": the study buddy. A small bench instrument with a phosphor screen for
 * a face, a probe lead with a clock LED, and two little stand legs.
 * Clean line art; the screen stays dark in both themes, like a real scope.
 */
export type Mood = 'idle' | 'happy' | 'oops' | 'cheer' | 'sleep' | 'stretch' | 'wave';

type Props = {
  mood?: Mood;
  /** Change to replay the mood's one-shot animation. */
  moodKey?: number | string;
  size?: number;
  className?: string;
  label?: string;
};

const ARMS_DOWN = { l: 'M24 62 L15 72 L17 83', r: 'M96 62 L105 72 L103 83' };
const ARMS_UP = { l: 'M24 56 L13 45 L15 33', r: 'M96 56 L107 45 L105 33' };
const ARMS_WAVE = { l: 'M24 62 L15 72 L17 83', r: 'M96 56 L108 47 L106 35' };

/** Mouths are tiny traces. */
const MOUTH: Record<Mood, string> = {
  idle: 'M49 67 H56 V64 H64 V67 H71',
  wave: 'M49 67 H56 V64 H64 V67 H71',
  happy: 'M48 63.5 V68.5 H72 V63.5',
  cheer: 'M46 62.5 V69.5 H74 V62.5',
  oops: 'M49 67.5 L53 65 L57 67.5 L61 65 L65 67.5 L69 65',
  sleep: 'M53 67 H67',
  stretch: 'M53 67 H67',
};

export function Mascot({ mood = 'idle', moodKey, size = 96, className = '', label }: Props) {
  const arms = mood === 'cheer' || mood === 'stretch' ? ARMS_UP : mood === 'wave' ? ARMS_WAVE : ARMS_DOWN;
  const closed = mood === 'sleep' || mood === 'stretch';
  const happy = mood === 'happy' || mood === 'cheer';
  return (
    <span
      className={`mascot mood-${mood} ${className}`}
      style={{ width: size, height: size }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <span className="mascot-motion" key={`${mood}-${moodKey ?? ''}`}>
        <svg viewBox="0 0 120 120" width={size} height={size} className="mascot-svg">
          <ellipse className="m-shadow" cx="60" cy="111" rx="28" ry="3" />

          {/* probe lead + clock LED */}
          <path className="m-line" d="M76 30 C76 22 84 21 86 15" fill="none" />
          <circle className="m-light" cx="87.5" cy="11.5" r="4" />

          {/* stand legs */}
          <path className="m-line" d="M40 92 V104 H33" fill="none" />
          <path className="m-line" d="M80 92 V104 H87" fill="none" />

          {/* arms */}
          <g className="m-arms">
            <path className="m-line m-arm-l" d={arms.l} fill="none" />
            <path className="m-line m-arm-r" d={arms.r} fill="none" />
          </g>

          {/* case */}
          <rect className="m-body" x="24" y="30" width="72" height="62" rx="9" />
          <rect className="m-screen" x="31" y="37" width="58" height="40" rx="4" />
          <path className="m-graticule" d="M60 39 V75 M33 57 H87" />
          <g className="m-scan-clip">
            <rect className="m-scan" x="32" y="38" width="56" height="3" />
          </g>

          {/* face, drawn on the screen */}
          <g className="m-face">
            <g className="m-eyes">
              {closed ? (
                <>
                  <path d="M44 53 Q48 56 52 53" />
                  <path d="M68 53 Q72 56 76 53" />
                </>
              ) : happy ? (
                <>
                  <path d="M43.5 55 L48 50 L52.5 55" />
                  <path d="M67.5 55 L72 50 L76.5 55" />
                </>
              ) : mood === 'oops' ? (
                <>
                  <circle className="m-dot" cx="48" cy="54" r="2.6" />
                  <circle className="m-dot" cx="72" cy="54" r="2.6" />
                </>
              ) : (
                <>
                  <path d="M48 49.5 V56.5" />
                  <path d="M72 49.5 V56.5" />
                </>
              )}
            </g>
            <path className="m-mouth" d={MOUTH[mood]} />
          </g>

          {/* front panel: two knobs and a vent */}
          <circle className="m-knob" cx="38" cy="84.5" r="3" />
          <circle className="m-knob" cx="47" cy="84.5" r="3" />
          <path className="m-line m-vent" d="M64 84.5 H84" fill="none" />

          {mood === 'oops' && (
            <text className="m-note" x="99" y="34">
              ?
            </text>
          )}
          {mood === 'sleep' && (
            <g className="m-zzz">
              <text x="96" y="34">z</text>
              <text x="104" y="22">z</text>
            </g>
          )}
          {mood === 'cheer' && (
            <g className="m-sparks">
              <path d="M10 26 h6 M13 23 v6" />
              <path d="M104 18 h6 M107 15 v6" />
              <path d="M20 9 h4 M22 7 v4" />
            </g>
          )}
        </svg>
      </span>
    </span>
  );
}
