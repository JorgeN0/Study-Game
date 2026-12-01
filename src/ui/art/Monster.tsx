/**
 * Procedurally assembled, hand-drawn monsters. Every enemy gets a random body,
 * color, eye count, horns, teeth, spikes, arms (and a crown for bosses).
 */
import type { MonsterLook } from '../../engine/battle';

export type MonsterAnim = 'idle' | 'hit' | 'block' | 'attack' | 'defeated';

const BODIES = [
  // round blob
  'M80 40 C112 38 132 62 130 96 C128 126 106 140 80 140 C52 140 30 126 30 96 C30 62 50 40 80 40 Z',
  // tall pear
  'M80 30 C100 30 108 50 112 70 C130 90 132 120 116 134 C100 146 60 146 44 134 C28 120 30 90 48 70 C52 50 60 30 80 30 Z',
  // wide box-ish
  'M36 52 C60 44 102 44 126 52 C134 80 134 112 126 136 C100 142 60 142 34 136 C26 112 26 80 36 52 Z',
  // ghosty with wavy hem
  'M80 34 C110 34 128 58 128 92 L128 136 C120 128 112 142 104 134 C96 128 88 142 80 134 C72 142 64 128 56 134 C48 142 40 128 32 136 L32 92 C32 58 50 34 80 34 Z',
];
const TOPS = [40, 30, 48, 34];

const EYES: Record<1 | 2 | 3, [number, number, number][]> = {
  1: [[80, 82, 17]],
  2: [
    [62, 82, 12],
    [98, 82, 12],
  ],
  3: [
    [58, 86, 10],
    [80, 74, 11],
    [102, 86, 10],
  ],
};

type Props = { look: MonsterLook; anim: MonsterAnim; animKey?: number; size?: number; label: string };

export function Monster({ look, anim, animKey, size = 150, label }: Props) {
  const top = TOPS[look.shape] ?? 40;
  const fill = `hsl(${look.hue} 70% 66%)`;
  const dark = `hsl(${look.hue} 55% 42%)`;
  const angry = look.crown;
  return (
    <span className={`monster m-${anim}`} style={{ width: size, height: size }} role="img" aria-label={label}>
      <span className="monster-motion" key={`${anim}-${animKey ?? 0}`}>
        <svg viewBox="0 0 160 160" width={size} height={size} className="boil monster-svg">
          <ellipse className="mo-shadow" cx="80" cy="152" rx="44" ry="6" />
          {/* feet */}
          <ellipse className="mo-part" cx="60" cy="142" rx="13" ry="7" style={{ fill: dark }} />
          <ellipse className="mo-part" cx="100" cy="142" rx="13" ry="7" style={{ fill: dark }} />
          {/* horns */}
          {look.horns && (
            <>
              <path className="mo-part mo-horn" d={`M56 ${top + 12} C44 ${top - 4} 40 ${top - 16} 46 ${top - 26} C52 ${top - 14} 60 ${top - 4} 68 ${top + 4} Z`} />
              <path className="mo-part mo-horn" d={`M104 ${top + 12} C116 ${top - 4} 120 ${top - 16} 114 ${top - 26} C108 ${top - 14} 100 ${top - 4} 92 ${top + 4} Z`} />
            </>
          )}
          {/* arms */}
          {look.arms && (
            <g className="mo-arms">
              <path className="mo-line" d="M34 100 C20 98 14 110 18 120" fill="none" />
              <path className="mo-line" d="M126 100 C140 98 146 110 142 120" fill="none" />
            </g>
          )}
          {/* body */}
          <path className="mo-body" d={BODIES[look.shape] ?? BODIES[0]} style={{ fill }} />
          {/* belly patch */}
          <path className="mo-belly" d="M58 116 C70 124 90 124 102 116" fill="none" style={{ stroke: dark }} />
          {/* spikes */}
          {look.spikes && (
            <path
              className="mo-part"
              style={{ fill: dark }}
              d={`M62 ${top + 4} L68 ${top - 10} L74 ${top + 1} L80 ${top - 13} L86 ${top + 1} L92 ${top - 10} L98 ${top + 4} Z`}
            />
          )}
          {/* crown */}
          {look.crown && (
            <path
              className="mo-part mo-crown"
              d={`M60 ${top - 6} L62 ${top - 30} L71 ${top - 18} L80 ${top - 34} L89 ${top - 18} L98 ${top - 30} L100 ${top - 6} Z`}
            />
          )}
          {/* eyes */}
          <g className="mo-eyes">
            {EYES[look.eyes].map(([x, y, r], i) => (
              <g key={i}>
                <circle className="mo-eye" cx={x} cy={y} r={r} />
                <circle className="mo-pupil" cx={x + r * 0.15} cy={y + r * 0.15} r={r * 0.45} />
                <circle className="mo-glint" cx={x + r * 0.32} cy={y - r * 0.12} r={r * 0.16} />
              </g>
            ))}
            {angry && (
              <>
                <path className="mo-line" d="M48 66 L72 72" fill="none" />
                <path className="mo-line" d="M112 66 L88 72" fill="none" />
              </>
            )}
          </g>
          {/* mouth */}
          {look.teeth ? (
            <g>
              <path className="mo-mouth" d="M60 106 C70 116 90 116 100 106 Z" />
              <path className="mo-teeth" d="M64 107 L68 113 L72 108 L76 114 L80 108 L84 114 L88 108 L92 113 L96 107" fill="none" />
            </g>
          ) : (
            <path className="mo-line" d="M64 108 q8 6 16 0 q8 -6 16 0" fill="none" />
          )}
          {/* defeat swirl eyes overlay */}
          {anim === 'defeated' && (
            <g className="mo-ko">
              <path className="mo-line" d="M56 76 l14 12 M70 76 l-14 12 M90 76 l14 12 M104 76 l-14 12" />
            </g>
          )}
        </svg>
        {anim === 'block' && (
          <svg viewBox="0 0 64 64" className="mo-shield" aria-hidden="true">
            <path d="M32 6 C40 9 48 9 55 10 C56 30 52 46 32 58 C12 46 8 30 9 10 C16 9 24 9 32 6 Z" />
          </svg>
        )}
      </span>
    </span>
  );
}
