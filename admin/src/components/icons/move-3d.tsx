import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M5 3.82 L5 15.23 C5 15.65 5.34 16 5.76 16 L17.17 16 M5.22 15.77 L10.35 10.64 M2.70 5.8 L4.45 4.04 C4.75 3.74 5.24 3.74 5.54 4.04 L7.29 5.8 M15.2 13.70 L16.95 15.45 C17.25 15.75 17.25 16.24 16.95 16.54 L15.2 18.29"/>';
const o16 = '<path d="M3.75 2.50 L3.75 11.63 C3.75 11.97 4.02 12.25 4.36 12.25 L13.49 12.25 M3.93 12.07 L8.03 7.96 M1.91 4.09 L3.31 2.68 C3.55 2.44 3.94 2.44 4.18 2.68 L5.58 4.09 M11.91 10.41 L13.31 11.81 C13.55 12.05 13.55 12.44 13.31 12.68 L11.91 14.08"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** Move 3d (Design). Outline and Solid, drawn at 20 px and fitted to 16. */
export function Move3dIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
