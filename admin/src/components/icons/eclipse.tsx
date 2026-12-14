import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M2 10 A8 8 0 1 0 18 10 A8 8 0 1 0 2 10 Z"/><path d="M10 2 A6.34 6.34 0 1 0 18 10"/>';
const s20 = '<path d="M2 10 A8 8 0 1 0 18 10 A8 8 0 1 0 2 10 Z"/><path d="M10 2 A8 8 0 0 1 18 10 A6.34 6.34 0 1 1 10 2 Z" fill="currentColor" stroke="none"/>';
const o16 = '<path d="M1.6 8 A6.4 6.4 0 1 0 14.4 8 A6.4 6.4 0 1 0 1.6 8 Z"/><path d="M8 1.6 A5.07 5.07 0 1 0 14.4 8"/>';
const s16 = '<path d="M1.6 8 A6.4 6.4 0 1 0 14.4 8 A6.4 6.4 0 1 0 1.6 8 Z"/><path d="M8 1.6 A6.4 6.4 0 0 1 14.4 8 A5.07 5.07 0 1 1 8 1.6 Z" fill="currentColor" stroke="none"/>';
const data = { o20, s20: s20, o16, s16: s16 };

/** Eclipse (Nature). Outline and Solid, drawn at 20 px and fitted to 16. */
export function EclipseIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
