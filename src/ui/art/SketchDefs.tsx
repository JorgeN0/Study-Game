/**
 * Shared SVG filters that give line art a hand-drawn wobble.
 * Mounted once at the app root. `sk1..sk3` differ only by noise seed;
 * cycling between them ("line boil") makes drawings look alive.
 */
export function SketchDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        {[1, 2, 3].map((seed) => (
          <filter id={`sk${seed}`} key={seed} x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed={seed * 7} result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        ))}
      </defs>
    </svg>
  );
}
