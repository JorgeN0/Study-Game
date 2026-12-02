/**
 * Line icons for the lab theme. One stroke weight, currentColor, 24px grid.
 * Used instead of emoji so every platform shows the same crisp glyph.
 */
export type IconName =
  | 'sword'
  | 'crown'
  | 'lock'
  | 'check'
  | 'cross'
  | 'pencil'
  | 'trash'
  | 'sound'
  | 'mute'
  | 'heart'
  | 'star'
  | 'warn'
  | 'play'
  | 'pause'
  | 'cap'
  | 'bolt'
  | 'chain'
  | 'wave'
  | 'trophy'
  | 'chart';

const PATHS: Record<IconName, string> = {
  sword: 'M14.5 4.5 H19.5 V9.5 L10 19 L5 14 Z M7.5 16.5 L4 20 M5 14 L3.5 15.5 M10 19 L8.5 20.5',
  crown: 'M4 18 V8 L8.5 12 L12 5 L15.5 12 L20 8 V18 Z M4 21 H20',
  lock: 'M6 11 H18 V20 H6 Z M8.5 11 V8 A3.5 3.5 0 0 1 15.5 8 V11 M12 14.5 V16.5',
  check: 'M5 12.5 L10 17.5 L19 7',
  cross: 'M6 6 L18 18 M18 6 L6 18',
  pencil: 'M4 20 L5 15.5 L15.5 5 L19 8.5 L8.5 19 Z M13 7.5 L16.5 11',
  trash: 'M4 7 H20 M9 7 V4.5 H15 V7 M6.5 7 L7.5 20 H16.5 L17.5 7 M10.5 11 V16 M13.5 11 V16',
  sound: 'M4 9.5 H8 L13 5 V19 L8 14.5 H4 Z M16.5 9 A4 4 0 0 1 16.5 15 M18.5 6.5 A7.5 7.5 0 0 1 18.5 17.5',
  mute: 'M4 9.5 H8 L13 5 V19 L8 14.5 H4 Z M16.5 9.5 L21 14 M21 9.5 L16.5 14',
  heart: 'M12 19.5 L4.6 12.3 A4.3 4.3 0 0 1 12 6.6 A4.3 4.3 0 0 1 19.4 12.3 Z',
  star: 'M12 3.8 L14.5 9 L20.1 9.6 L15.9 13.4 L17.1 19 L12 16.2 L6.9 19 L8.1 13.4 L3.9 9.6 L9.5 9 Z',
  warn: 'M12 4 L21 19.5 H3 Z M12 10 V14 M12 16.5 V17',
  play: 'M8 5.5 V18.5 L18.5 12 Z',
  pause: 'M8 5.5 V18.5 M16 5.5 V18.5',
  cap: 'M2.5 9.5 L12 5 L21.5 9.5 L12 14 Z M6.5 11.5 V16 C9 18.5 15 18.5 17.5 16 V11.5 M21.5 9.5 V14.5',
  bolt: 'M13.5 3 L5.5 13.5 H11.5 L10.5 21 L18.5 10.5 H12.5 Z',
  chain: 'M10 14 L14 10 M8.5 11.5 L6.5 13.5 A3.5 3.5 0 0 0 11.5 18.5 L13.5 16.5 M15.5 12.5 L17.5 10.5 A3.5 3.5 0 0 0 12.5 5.5 L10.5 7.5',
  wave: 'M2.5 16 H6.5 V8 H11.5 V16 H16.5 V8 H21.5',
  trophy: 'M7.5 4.5 H16.5 V10 A4.5 4.5 0 0 1 7.5 10 Z M7.5 6.5 H4.5 A3 3 0 0 0 7.8 11.5 M16.5 6.5 H19.5 A3 3 0 0 1 16.2 11.5 M12 14.5 V18 M8.5 20 H15.5',
  chart: 'M4 4 V20 H20 M7.5 15.5 L11 11.5 L14 14 L19 7.5 M15.5 7.5 H19 V11',
};

const FILLED = new Set<IconName>(['heart', 'star', 'play']);

type Props = {
  name: IconName;
  size?: number;
  /** Fill the shape (hearts, stars). Defaults to true for those, outline otherwise. */
  filled?: boolean;
  className?: string;
  label?: string;
};

export function Icon({ name, size = 20, filled, className = '', label }: Props) {
  const fill = (filled ?? FILLED.has(name)) ? 'currentColor' : 'none';
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={`icon icon-${name} ${className}`}
      fill={fill}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
