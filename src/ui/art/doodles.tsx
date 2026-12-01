/** Hand-drawn doodle art. Original drawings, inline SVG, themed with CSS variables. */
import type { Mode } from '../../topics/flipflops/generate';

/* ---------------- Mode illustrations ---------------- */

export function ModeArt({ mode }: { mode: Mode }) {
  return (
    <svg viewBox="0 0 96 64" className={`doodle mode-art art-${mode}`} aria-hidden="true">
      {mode === 'rule-rush' && (
        <g>
          <path className="d-speed" d="M8 22 H26 M4 34 H22 M10 46 H28" />
          <path className="d-fill-gold" d="M56 4 L36 36 H50 L42 60 L68 24 H54 L62 4 Z" />
          <path className="d-glow" d="M74 14 l6 -4 M78 30 h7 M74 46 l6 4" />
        </g>
      )}
      {mode === 'tick-chain' && (
        <g className="d-chain">
          <rect className="d-link d-link-1" x="6" y="22" width="30" height="20" rx="10" transform="rotate(-8 21 32)" />
          <rect className="d-link d-link-2" x="32" y="22" width="30" height="20" rx="10" transform="rotate(6 47 32)" />
          <rect className="d-link d-link-3" x="58" y="22" width="30" height="20" rx="10" transform="rotate(-5 73 32)" />
          <text className="d-bit" x="17" y="16">0</text>
          <text className="d-bit" x="44" y="16">1</text>
          <text className="d-bit" x="70" y="16">1</text>
        </g>
      )}
      {mode === 'waveform' && (
        <g>
          <path className="d-grid" d="M6 50 H90" />
          <path className="d-wave" d="M6 44 H18 V16 H34 V44 H50 V16 H66 V44 H90" />
          <path className="d-arrow" d="M34 20 V38 M29 33 L34 39 L39 33" />
          <path className="d-arrow" d="M66 20 V38 M61 33 L66 39 L71 33" />
        </g>
      )}
      {mode === 'clear-boss' && (
        <g className="d-boss">
          {/* horns + crown */}
          <path className="d-fill-horn" d="M30 20 L24 6 L36 16 Z M66 20 L72 6 L60 16 Z" />
          <path className="d-fill-gold" d="M38 16 L41 6 L48 13 L55 6 L58 16 Z" />
          {/* body */}
          <path className="d-fill-boss" d="M26 22 C40 14 56 14 70 22 C76 34 76 48 70 58 C56 63 40 63 26 58 C20 48 20 34 26 22 Z" />
          {/* angry-ish but cute eyes */}
          <path className="d-ink" d="M34 33 L44 36 M62 33 L52 36" />
          <circle className="d-fill-ink" cx="40" cy="40" r="3" />
          <circle className="d-fill-ink" cx="56" cy="40" r="3" />
          <path className="d-ink" d="M40 51 L44 48 L48 51 L52 48 L56 51" />
          {/* CLR′ sign */}
          <g className="d-sign">
            <rect className="d-fill-paper" x="70" y="34" width="24" height="14" rx="3" transform="rotate(8 82 41)" />
            <text x="72" y="45" transform="rotate(8 82 41)">CLR′</text>
          </g>
        </g>
      )}
    </svg>
  );
}

/* ---------------- Rank badges ---------------- */

const RANK_TONES = ['bronze', 'silver', 'teal', 'violet', 'gold'] as const;

export function RankBadge({ index, size = 56 }: { index: number; size?: number }) {
  const tone = RANK_TONES[Math.max(0, Math.min(4, index))];
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={`doodle rank-badge tone-${tone}`} aria-hidden="true">
      <path className="rb-rays" d="M32 1 V7 M32 57 V63 M1 32 H7 M57 32 H63 M10 10 L14 14 M50 50 L54 54 M54 10 L50 14 M10 54 L14 50" />
      <path className="rb-shield" d="M32 6 C40 9 48 9 55 10 C56 30 52 46 32 58 C12 46 8 30 9 10 C16 9 24 9 32 6 Z" />
      <g className="rb-icon">
        {index === 0 && (
          // Latch: a padlock
          <>
            <path d="M24 30 V24 C24 15 40 15 40 24 V30" fill="none" />
            <path className="rb-fill" d="M20 30 C28 29 36 29 44 30 C45 36 45 41 44 46 C36 47 28 47 20 46 C19 41 19 36 20 30 Z" />
            <circle cx="32" cy="37" r="2.4" className="rb-dot" />
          </>
        )}
        {index === 1 && (
          // Flip-Flop: two states swapping
          <>
            <path d="M18 26 H42 M36 20 L43 26 L36 32" fill="none" />
            <path d="M46 40 H22 M28 34 L21 40 L28 46" fill="none" />
            <text x="12" y="30" className="rb-bit">0</text>
            <text x="46" y="44" className="rb-bit">1</text>
          </>
        )}
        {index === 2 && (
          // Clocked: clock face
          <>
            <circle className="rb-fill" cx="32" cy="31" r="14" />
            <path d="M32 22 V31 L39 35" fill="none" />
            <path d="M18 50 H24 V46 H32 V50 H40 V46 H46" fill="none" />
          </>
        )}
        {index === 3 && (
          // Edge-Triggered: a falling edge bolt
          <path className="rb-fill" d="M36 12 L22 34 H32 L26 52 L44 28 H34 L40 12 Z" />
        )}
        {index === 4 && (
          // Sequential Pro: crown over a waveform
          <>
            <path className="rb-fill" d="M17 36 L19 18 L27 27 L32 15 L37 27 L45 18 L47 36 Z" />
            <path d="M16 46 H22 V41 H30 V46 H36 V41 H44 V46 H48" fill="none" />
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
        {id === 'streak5' && <FlamePath />}
        {id === 'streak10' && (
          <>
            <g transform="translate(-6 2) scale(0.85)">
              <FlamePath />
            </g>
            <g transform="translate(10 2) scale(0.85)">
              <FlamePath />
            </g>
          </>
        )}
        {id === 'waveform20' && (
          <>
            <path className="aa-line" d="M9 30 H15 V18 H23 V30 H29 V18 H37" fill="none" />
            <path className="aa-check" d="M28 33 L32 37 L40 27" fill="none" />
          </>
        )}
        {id === 'bossPerfect' && <path className="aa-fill" d="M11 32 L13 16 L19 24 L24 13 L29 24 L35 16 L37 32 Z" />}
        {id === 'threeBlocks' && (
          <>
            <rect className="aa-fill" x="12" y="28" width="11" height="9" rx="2" />
            <rect className="aa-fill" x="25" y="28" width="11" height="9" rx="2" />
            <rect className="aa-fill" x="18.5" y="17" width="11" height="9" rx="2" />
          </>
        )}
      </g>
      {!got && (
        <g className="aa-lock">
          <path d="M31 33 V30 C31 25 39 25 39 30 V33" fill="none" />
          <rect x="29" y="33" width="12" height="9" rx="2" />
        </g>
      )}
    </svg>
  );
}

function FlamePath() {
  return (
    <path
      className="aa-flame"
      d="M24 8 C27 15 34 18 34 28 C34 35 29 39 24 39 C19 39 14 35 14 28 C14 23 17 20 19 17 C20 21 22 22 23 22 C22 17 22 12 24 8 Z"
    />
  );
}

/* ---------------- Streak flame (header) ---------------- */

export function Flame({ level }: { level: number }) {
  // level 0 = no streak (ember), 1..4 = multiplier
  return (
    <svg viewBox="0 0 32 40" className={`doodle flame flame-${level}`} aria-hidden="true">
      <g className="flame-body">
        <path
          className="flame-outer"
          d="M16 2 C20 10 28 14 28 25 C28 33 22 38 16 38 C10 38 4 33 4 25 C4 19 8 15 10 11 C11 16 13 17 14 17 C13 12 13 7 16 2 Z"
        />
        <path className="flame-inner" d="M16 16 C18 21 22 24 22 29 C22 33 19 35 16 35 C13 35 10 33 10 29 C10 26 12 24 13 22 C14 24 15 24 15.5 24 C15 21 15 18 16 16 Z" />
      </g>
    </svg>
  );
}
