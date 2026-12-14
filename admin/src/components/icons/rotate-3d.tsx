import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M13.60 6.08 A4.12 8.24 0 1 0 10.82 18.03 M15.97 12.88 A8.24 4.12 0 1 1 17.93 8.76 M13.29 11.44 L15.25 12.42 C15.76 12.67 15.97 13.29 15.72 13.80 L14.73 15.76"/>';
const o16 = '<path d="M10.88 4.86 A3.29 6.59 0 1 0 8.65 14.42 M12.77 10.30 A6.59 3.29 0 1 1 14.34 7.01 M10.63 9.15 L12.20 9.93 C12.61 10.14 12.77 10.63 12.57 11.04 L11.79 12.61"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** Rotate 3d (Design). Outline and Solid, drawn at 20 px and fitted to 16. */
export function Rotate3dIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
