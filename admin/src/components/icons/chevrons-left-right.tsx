import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M7.4 5.58 L4.45 8.52 C3.63 9.34 3.63 10.65 4.45 11.47 L7.4 14.42 M12.6 5.58 L15.54 8.52 C16.36 9.34 16.36 10.65 15.54 11.47 L12.6 14.42"/>';
const o16 = '<path d="M5.92 4.46 L3.56 6.82 C2.91 7.47 2.91 8.52 3.56 9.17 L5.92 11.53 M10.08 4.46 L12.44 6.82 C13.08 7.47 13.08 8.52 12.44 9.17 L10.08 11.53"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** Chevrons left right (Arrows). Outline and Solid, drawn at 20 px and fitted to 16. */
export function ChevronsLeftRightIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
