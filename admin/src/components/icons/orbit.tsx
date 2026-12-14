import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M8.68 17.72 A7.82 7.82 0 0 0 16.77 6.06 M11.31 2.27 A7.82 7.82 0 0 0 3.22 13.94"/><circle cx="10" cy="10" r="2.46"/><circle cx="15.51" cy="4.48" r="1.68"/><circle cx="4.48" cy="15.51" r="1.68"/>';
const s20 = '<path d="M8.68 17.72 A7.82 7.82 0 0 0 16.77 6.06 M11.31 2.27 A7.82 7.82 0 0 0 3.22 13.94"/><circle cx="10" cy="10" r="2.46" fill="currentColor"/><circle cx="15.51" cy="4.48" r="1.68" fill="currentColor"/><circle cx="4.48" cy="15.51" r="1.68" fill="currentColor"/>';
const o16 = '<path d="M6.94 14.17 A6.26 6.26 0 0 0 13.42 4.84 M9.05 1.82 A6.26 6.26 0 0 0 2.57 11.15"/><circle cx="8" cy="8" r="1.97"/><circle cx="12.41" cy="3.58" r="1.34"/><circle cx="3.58" cy="12.41" r="1.34"/>';
const s16 = '<path d="M6.94 14.17 A6.26 6.26 0 0 0 13.42 4.84 M9.05 1.82 A6.26 6.26 0 0 0 2.57 11.15"/><circle cx="8" cy="8" r="1.97" fill="currentColor"/><circle cx="12.41" cy="3.58" r="1.34" fill="currentColor"/><circle cx="3.58" cy="12.41" r="1.34" fill="currentColor"/>';
const data = { o20, s20: s20, o16, s16: s16 };

/** Orbit (Nature). Outline and Solid, drawn at 20 px and fitted to 16. */
export function OrbitIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
