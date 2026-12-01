import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M4 6.4 L4 14.93 A1.06 1.06 0 0 0 5.06 16 L13.33 16 M4.37 15.62 L9.86 10.13"/><circle cx="4" cy="4.26" r="2.13"/><circle cx="15.46" cy="16" r="2.13"/>';
const s20 = '<path d="M4 6.4 L4 14.93 A1.06 1.06 0 0 0 5.06 16 L13.33 16 M4.37 15.62 L9.86 10.13"/><circle cx="4" cy="4.26" r="2.13" fill="currentColor"/><circle cx="15.46" cy="16" r="2.13" fill="currentColor"/>';
const o16 = '<path d="M3.75 5.07 L3.75 11.89 A0.85 0.85 0 0 0 4.60 12.75 L11.21 12.75 M4.04 12.45 L8.44 8.05"/><circle cx="3.75" cy="3.36" r="1.70"/><circle cx="12.92" cy="12.75" r="1.70"/>';
const s16 = '<path d="M3.75 5.07 L3.75 11.89 A0.85 0.85 0 0 0 4.60 12.75 L11.21 12.75 M4.04 12.45 L8.44 8.05"/><circle cx="3.75" cy="3.36" r="1.70" fill="currentColor"/><circle cx="12.92" cy="12.75" r="1.70" fill="currentColor"/>';
const data = { o20, s20: s20, o16, s16: s16 };

/** Scale 3d (Design). Outline and Solid, drawn at 20 px and fitted to 16. */
export function Scale3dIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
