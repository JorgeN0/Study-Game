/** Lab-theme line art: mode plates, rank badges, achievement badges, streak meter. Inline SVG, themed by CSS variables. */
import type { Mode } from '../../topics/flipflops/generate';
import type { SeqMode } from '../../topics/sequential/generate';

/* ---------------- Mode illustrations ---------------- */

export function ModeArt({ mode }: { mode: Mode | SeqMode }) {
  return (
    <svg viewBox="0 0 96 64" className={`doodle mode-art art-${mode}`} aria-hidden="true">
      <path className="d-grat" d="M4 8 H92 M4 32 H92 M4 56 H92 M26 4 V60 M48 4 V60 M70 4 V60" />
      {mode === 'rule-rush' && (
        <g>
          <path className="d-trace" d="M6 46 H40 V18 H56" />
          <path className="d-trace-amber d-edge" d="M56 18 V46 H90" />
          <circle className="d-sample" cx="52" cy="18" r="3.2" />
          <text className="d-label" x="62" y="14">q★</text>
        </g>
      )}
      {mode === 'tick-chain' && (
        <g>
          <rect className="d-reg" x="6" y="20" width="20" height="24" rx="3" />
          <rect className="d-reg" x="38" y="20" width="20" height="24" rx="3" />
          <rect className="d-reg d-reg-hot" x="70" y="20" width="20" height="24" rx="3" />
          <path className="d-link" d="M26 32 H38 M34 28 L38 32 L34 36 M58 32 H70 M66 28 L70 32 L66 36" />
          <text className="d-bit" x="12" y="37">0</text>
          <text className="d-bit" x="44" y="37">1</text>
          <text className="d-bit d-bit-hot" x="76" y="37">1</text>
        </g>
      )}
      {mode === 'waveform' && (
        <g>
          <path className="d-trace" d="M6 44 H18 V16 H34 V44 H50 V16 H66 V44 H90" />
          <path className="d-arrow" d="M34 22 V36 M30 32 L34 36 L38 32" />
          <path className="d-arrow" d="M66 22 V36 M62 32 L66 36 L70 32" />
        </g>
      )}
      {mode === 'clear-boss' && (
        <g>
          <path className="d-crown" d="M38 14 V5 L43 9 L48 3 L53 9 L58 5 V14 Z" />
          <path className="d-trace" d="M6 28 H30 V20 H60 V28 H90" />
          <path className="d-async" d="M6 42 H40 V54 H56 V42 H90" />
          <text className="d-label d-label-async" x="60" y="54">CLR′</text>
        </g>
      )}
      {mode === 'state-trace' && (
        <g>
          <circle className="d-reg" cx="22" cy="30" r="12" />
          <circle className="d-reg d-reg-hot" cx="72" cy="30" r="12" />
          <path className="d-link" d="M34 25 C46 16 50 16 60 25 M56 21 L60 25 L55 27" />
          <path className="d-link" d="M60 36 C50 45 46 45 34 36 M38 40 L34 36 L39 34" />
          <text className="d-bit" x="18" y="35">A</text>
          <text className="d-bit d-bit-hot" x="68" y="35">B</text>
          <text className="d-label" x="42" y="12">1</text>
          <text className="d-label" x="42" y="56">0</text>
        </g>
      )}
      {mode === 'design-maps' && (
        <g>
          <path className="d-link" d="M10 12 H86 M10 26 H86 M10 40 H86 M10 54 H86 M30 8 V58 M52 8 V58" />
          <text className="d-bit" x="14" y="23">01</text>
          <text className="d-bit" x="14" y="37">10</text>
          <text className="d-bit" x="14" y="51">11</text>
          <text className="d-bit d-bit-hot" x="36" y="23">1</text>
          <text className="d-bit d-bit-hot" x="36" y="37">X</text>
          <text className="d-bit d-bit-hot" x="36" y="51">X</text>
          <text className="d-label" x="60" y="23">X</text>
          <text className="d-label" x="60" y="37">1</text>
          <text className="d-label" x="60" y="51">0</text>
        </g>
      )}
      {mode === 'analysis' && (
        <g>
          <rect className="d-reg d-reg-hot" x="58" y="14" width="28" height="36" rx="3" />
          <text className="d-bit d-bit-hot" x="64" y="30">JK</text>
          <text className="d-label" x="64" y="44">A★</text>
          <path className="d-link" d="M40 24 H58 M40 40 H58" />
          <text className="d-label" x="6" y="28">xB′</text>
          <text className="d-label" x="6" y="44">x′</text>
        </g>
      )}
    </svg>
  );
}

/* ---------------- Rank badges ---------------- */

const RANK_TONES = ['bronze', 'silver', 'green', 'violet', 'gold'] as const;

export function RankBadge({ index, size = 56 }: { index: number; size?: number }) {
  const tone = RANK_TONES[Math.max(0, Math.min(4, index))];
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={`doodle rank-badge tone-${tone}`} aria-hidden="true">
      <path className="rb-rays" d="M32 0 V5 M32 59 V64 M0 32 H5 M59 32 H64 M9 9 L13 13 M51 51 L55 55 M55 9 L51 13 M9 55 L13 51" />
      <path className="rb-shield" d="M32 5 L55 18.5 V45.5 L32 59 L9 45.5 V18.5 Z" />
      <path className="rb-inner" d="M32 10 L50.5 21 V43 L32 54 L13.5 43 V21 Z" />
      <g className="rb-icon">
        {index === 0 && (
          // Latch: a padlock
          <>
            <path d="M26 30 V26 C26 18 38 18 38 26 V30" />
            <rect x="22" y="30" width="20" height="14" rx="2" />
            <path d="M32 35 V39" />
          </>
        )}
        {index === 1 && (
          // Flip-Flop: two states swapping
          <>
            <path d="M20 27 H42 M37 23 L42 27 L37 31" />
            <path d="M44 38 H22 M27 34 L22 38 L27 42" />
          </>
        )}
        {index === 2 && (
          // Clocked: a clock over a square wave
          <>
            <circle cx="32" cy="28" r="9" />
            <path d="M32 23 V28 L36 30" />
            <path d="M19 45 H24 V40 H32 V45 H40 V40 H45" />
          </>
        )}
        {index === 3 && (
          // Edge-Triggered: a falling edge with its arrow
          <>
            <path d="M18 24 H32 V42 H46" />
            <path d="M38 28 V36 M35 33 L38 36 L41 33" />
          </>
        )}
        {index === 4 && (
          // Sequential Pro: circlet over a waveform
          <>
            <path d="M20 34 V22 L26 27 L32 19 L38 27 L44 22 V34 Z" />
            <path d="M19 44 H24 V39 H31 V44 H37 V39 H45" />
          </>
        )}
      </g>
    </svg>
  );
}

/* ---------------- Achievement badges ---------------- */

export function AchievementArt({ id, got }: { id: string; got: boolean }) {
  return (
    <svg viewBox="0 0 48 48" width="44" height="44" className={`doodle ach-art ${got ? 'got' : 'locked'}`} aria-hidden="true">
      <circle className="aa-ring" cx="24" cy="24" r="20" />
      <g className="aa-icon">
        {id === 'streak5' && <Bars n={3} />}
        {id === 'streak10' && <Bars n={4} />}
        {id === 'waveform20' && (
          <>
            <path d="M10 30 H15 V18 H22 V30 H27 V18 H34" />
            <path className="aa-check" d="M28 32 L32 36 L39 27" />
          </>
        )}
        {id === 'bossPerfect' && <path d="M13 31 V18 L18.5 23 L24 15 L29.5 23 L35 18 V31 Z" />}
        {id === 'threeBlocks' && (
          <>
            <rect x="12" y="27" width="10" height="9" rx="1.5" />
            <rect x="26" y="27" width="10" height="9" rx="1.5" />
            <rect x="19" y="16" width="10" height="9" rx="1.5" />
          </>
        )}
      </g>
      {!got && (
        <g className="aa-lock">
          <path d="M32 33 V30.5 C32 26 39 26 39 30.5 V33" />
          <rect x="30" y="33" width="11" height="8.5" rx="1.5" />
        </g>
      )}
    </svg>
  );
}

function Bars({ n }: { n: number }) {
  return (
    <>
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} className={i < n ? 'aa-bar on' : 'aa-bar'} x={12 + i * 6.5} y={32 - i * 4.5} width="4" height={5 + i * 4.5} rx="1" />
      ))}
    </>
  );
}

/* ---------------- Streak meter (header) ---------------- */

/** Signal bars: level 0 = no streak, 1..4 = multiplier. */
export function StreakMeter({ level }: { level: number }) {
  return (
    <svg viewBox="0 0 24 24" className={`doodle streak-meter sm-${level}`} aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} className={i < level ? 'sm-bar on' : 'sm-bar'} x={2 + i * 5.5} y={17 - i * 4} width="3.6" height={5 + i * 4} rx="1" />
      ))}
    </svg>
  );
}
