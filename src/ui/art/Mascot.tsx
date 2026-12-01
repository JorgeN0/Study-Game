/**
 * "Bit": the study buddy. A little chip creature with pin legs and a
 * square-wave antenna whose light blinks like a clock. Hand-drawn SVG.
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

const ARMS_DOWN = { l: 'M27 68 Q17 76 19 86', r: 'M93 68 Q103 76 101 86' };
const ARMS_UP = { l: 'M27 62 Q14 50 17 37', r: 'M93 62 Q106 50 103 37' };
const ARMS_WAVE = { l: 'M27 68 Q17 76 19 86', r: 'M93 62 Q108 52 104 38' };

export function Mascot({ mood = 'idle', moodKey, size = 96, className = '', label }: Props) {
  const arms = mood === 'cheer' || mood === 'stretch' ? ARMS_UP : mood === 'wave' ? ARMS_WAVE : ARMS_DOWN;
  const eyesClosed = mood === 'sleep' || mood === 'stretch';
  const happyEyes = mood === 'happy' || mood === 'cheer';
  return (
    <span
      className={`mascot mood-${mood} ${className}`}
      style={{ width: size, height: size }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <span className="mascot-motion" key={`${mood}-${moodKey ?? ''}`}>
        <svg viewBox="0 0 120 120" width={size} height={size} className="mascot-svg boil">
          {/* shadow */}
          <ellipse className="m-shadow" cx="60" cy="112" rx="30" ry="4" />

          {/* antenna: a little square wave with a clock light */}
          <path className="m-line" d="M60 37 V30 H67 V22 H60 V14" fill="none" />
          <circle className="m-light" cx="60" cy="10" r="4.5" />

          {/* legs (IC pins) */}
          <g className="m-legs">
            <path className="m-line" d="M44 94 L43 106 L38 107" fill="none" />
            <path className="m-line" d="M60 95 L60 107" fill="none" />
            <path className="m-line" d="M76 94 L77 106 L82 107" fill="none" />
          </g>

          {/* arms */}
          <g className="m-arms">
            <path className="m-line m-arm-l" d={arms.l} fill="none" />
            <path className="m-line m-arm-r" d={arms.r} fill="none" />
          </g>

          {/* body */}
          <path
            className="m-body"
            d="M30 40 C45 33 78 34 92 39 C97 55 98 78 93 92 C76 98 44 98 28 93 C23 76 23 55 30 40 Z"
          />
          <path className="m-belly" d="M38 47 C52 43 70 43 84 47" fill="none" />
          <circle className="m-notch" cx="38" cy="86" r="2.4" />

          {/* cheeks */}
          <ellipse className="m-cheek" cx="40" cy="73" rx="5" ry="3" />
          <ellipse className="m-cheek" cx="80" cy="73" rx="5" ry="3" />

          {/* eyes */}
          <g className="m-eyes">
            {eyesClosed ? (
              <>
                <path className="m-line" d="M41 62 Q47 66 53 62" fill="none" />
                <path className="m-line" d="M67 62 Q73 66 79 62" fill="none" />
              </>
            ) : happyEyes ? (
              <>
                <path className="m-line" d="M41 64 Q47 55 53 64" fill="none" />
                <path className="m-line" d="M67 64 Q73 55 79 64" fill="none" />
              </>
            ) : (
              <>
                <ellipse className="m-eye" cx="47" cy={mood === 'oops' ? 63 : 60} rx="5" ry="6.5" />
                <ellipse className="m-eye" cx="73" cy={mood === 'oops' ? 63 : 60} rx="5" ry="6.5" />
                <circle className="m-glint" cx="49" cy={mood === 'oops' ? 61 : 58} r="1.7" />
                <circle className="m-glint" cx="75" cy={mood === 'oops' ? 61 : 58} r="1.7" />
                {mood === 'oops' && (
                  <>
                    <path className="m-line" d="M40 52 L52 55" fill="none" />
                    <path className="m-line" d="M80 52 L68 55" fill="none" />
                  </>
                )}
              </>
            )}
          </g>

          {/* mouth */}
          {mood === 'happy' || mood === 'cheer' ? (
            <path className="m-mouth-open" d="M50 74 Q60 89 70 74 Z" />
          ) : mood === 'oops' ? (
            <path className="m-line" d="M51 80 q4.5 -4 9 0 q4.5 4 9 0" fill="none" />
          ) : mood === 'sleep' ? (
            <ellipse className="m-mouth-open" cx="60" cy="79" rx="3" ry="2.5" />
          ) : (
            <path className="m-line" d="M53 76 Q60 82 67 76" fill="none" />
          )}

          {/* extras */}
          {mood === 'oops' && <path className="m-sweat" d="M95 46 C99 52 100 56 96 58 C92 58 92 53 95 46 Z" />}
          {mood === 'sleep' && (
            <g className="m-zzz">
              <text x="92" y="34">z</text>
              <text x="101" y="22">z</text>
            </g>
          )}
          {mood === 'cheer' && (
            <g className="m-sparks">
              <path d="M12 26 l4 0 M14 24 l0 4" />
              <path d="M104 20 l5 0 M106.5 17.5 l0 5" />
              <path d="M20 10 l3 0 M21.5 8.5 l0 3" />
            </g>
          )}
        </svg>
      </span>
    </span>
  );
}
