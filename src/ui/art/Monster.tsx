/**
 * Procedurally assembled "signal phantoms". Every enemy gets a random
 * silhouette, hue, eye count, horns, crest, arms and mouth (and a circlet for
 * bosses). Clean geometric line art; colors come from `--h` so the same
 * drawing works in light and dark themes.
 */
import type { CSSProperties } from 'react';
import type { MonsterLook } from '../../engine/battle';

export type MonsterAnim = 'idle' | 'hit' | 'block' | 'attack' | 'defeated';

const BODIES = [
  // orb
  'M80 42 A48 48 0 1 1 79.9 42 Z',
  // crystal
  'M80 28 L118 52 V118 L80 142 L42 118 V52 Z',
  // chip
  'M48 50 H112 L128 66 V122 L112 138 H48 L32 122 V66 Z',
  // phantom with a square-wave hem
  'M80 34 C108 34 126 54 126 84 V138 H111 V128 H96 V138 H80 V128 H64 V138 H49 V128 H34 V84 C34 54 52 34 80 34 Z',
];
const TOPS = [42, 28, 50, 34];

const EYES: Record<1 | 2 | 3, [number, number, number][]> = {
  1: [[80, 82, 15]],
  2: [
    [63, 82, 11],
    [97, 82, 11],
  ],
  3: [
    [59, 86, 9],
    [80, 73, 10],
    [101, 86, 9],
  ],
};

type Props = { look: MonsterLook; anim: MonsterAnim; animKey?: number; size?: number; label: string };

export function Monster({ look, anim, animKey, size = 150, label }: Props) {
  const top = TOPS[look.shape] ?? 40;
  const style = { width: size, height: size, ['--h' as string]: String(look.hue) } as CSSProperties;
  return (
    <span className={`monster m-${anim} ${look.crown ? 'is-boss' : ''}`} style={style} role="img" aria-label={label}>
      <span className="monster-motion" key={`${anim}-${animKey ?? 0}`}>
        <svg viewBox="0 0 160 160" width={size} height={size} className="monster-svg">
          <ellipse className="mo-shadow" cx="80" cy="153" rx="42" ry="4" />

          {/* legs */}
          <path className="mo-line" d="M62 130 V148 H53 M98 130 V148 H107" fill="none" />

          {/* arms, behind the body so they always connect */}
          {look.arms && (
            <g className="mo-arms">
              <path className="mo-line" d="M50 98 L24 104 L18 120 M18 120 L13 124 M18 120 L20 126" fill="none" />
              <path className="mo-line" d="M110 98 L136 104 L142 120 M142 120 L147 124 M142 120 L140 126" fill="none" />
            </g>
          )}

          {/* horns */}
          {look.horns && (
            <>
              <path className="mo-part mo-horn" d={`M60 ${top + 12} L46 ${top - 22} L72 ${top + 4} Z`} />
              <path className="mo-part mo-horn" d={`M100 ${top + 12} L114 ${top - 22} L88 ${top + 4} Z`} />
            </>
          )}

          {/* crest: a sawtooth fin */}
          {look.spikes && (
            <path
              className="mo-part"
              d={`M60 ${top + 8} L66 ${top - 8} L72 ${top + 4} L80 ${top - 13} L88 ${top + 4} L94 ${top - 8} L100 ${top + 8} Z`}
            />
          )}

          <path className="mo-body" d={BODIES[look.shape] ?? BODIES[0]} />
          {/* a faint inner contour gives the body some volume without shading */}
          <path className="mo-contour" d="M58 124 H102" fill="none" />

          {look.crown && (
            <path
              className="mo-crown"
              d={`M62 ${top - 4} V${top - 24} L71 ${top - 14} L80 ${top - 31} L89 ${top - 14} L98 ${top - 24} V${top - 4} Z`}
            />
          )}

          <g className="mo-eyes">
            {EYES[look.eyes].map(([x, y, r], i) => (
              <g key={i}>
                <circle className="mo-eye" cx={x} cy={y} r={r} />
                <circle className="mo-iris" cx={x} cy={y} r={r * 0.62} />
                <ellipse className="mo-pupil" cx={x} cy={y} rx={r * 0.16} ry={r * 0.5} />
              </g>
            ))}
            {look.crown && <path className="mo-line" d="M48 64 L72 71 M112 64 L88 71" fill="none" />}
          </g>

          {look.teeth ? (
            <g>
              <path className="mo-mouth" d="M60 104 H100 L95 117 H65 Z" />
              <path className="mo-teeth" d="M63 106 L68 113 L73 106 L78 113 L83 106 L88 113 L93 106 L97 111" fill="none" />
            </g>
          ) : (
            <path className="mo-line" d="M64 111 H74 V106 H86 V111 H96" fill="none" />
          )}

          {anim === 'defeated' && (
            <g className="mo-ko">
              <path className="mo-line" d="M55 75 l14 13 M69 75 l-14 13 M91 75 l14 13 M105 75 l-14 13" />
            </g>
          )}
        </svg>
        {anim === 'block' && (
          <svg viewBox="0 0 64 64" className="mo-shield" aria-hidden="true">
            <path d="M32 5 L55 13 V31 C55 45 45 54 32 59 C19 54 9 45 9 31 V13 Z" />
            <path className="mo-shield-mark" d="M20 33 H26 V24 H38 V33 H44" />
          </svg>
        )}
      </span>
    </span>
  );
}
