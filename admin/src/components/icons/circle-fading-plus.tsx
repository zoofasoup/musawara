import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M10 2 A8 8 0 0 1 14.24 16.78 M10.83 17.95 A8 8 0 0 1 6.74 17.30 M4.05 15.35 A8 8 0 0 1 2.31 12.20 M2.07 8.88 A8 8 0 0 1 2.93 6.24 M5.07 3.69 A8 8 0 0 1 6.49 2.81"/><path d="M10 6.41 L10 13.58 M6.41 10 L13.58 10"/>';
const o16 = '<path d="M8.25 1.85 A6.4 6.4 0 0 1 11.64 13.67 M8.91 14.61 A6.4 6.4 0 0 1 5.64 14.09 M3.49 12.53 A6.4 6.4 0 0 1 2.09 10.01 M1.91 7.35 A6.4 6.4 0 0 1 2.59 5.24 M4.30 3.20 A6.4 6.4 0 0 1 5.44 2.49"/><path d="M8.25 5.38 L8.25 11.11 M5.38 8.25 L11.11 8.25"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** Circle fading plus (Status). Outline and Solid, drawn at 20 px and fitted to 16. */
export function CircleFadingPlusIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
