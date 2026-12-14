import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M4 3 L4 15.22 C4 15.65 4.34 16 4.78 16 L17 16 M4.22 15.77 L10.24 9.76"/>';
const o16 = '<path d="M3.25 2.35 L3.25 12.12 C3.25 12.47 3.53 12.75 3.87 12.75 L13.65 12.75 M3.43 12.56 L8.24 7.75"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** Axis 3d (Design). Outline and Solid, drawn at 20 px and fitted to 16. */
export function Axis3dIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
