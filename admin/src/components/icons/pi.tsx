import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M3.43 5 L16.82 5 M7 5 L7 15.71 M13 5 L13 13.67 A2.04 2.04 0 0 0 16.82 14.43"/>';
const o16 = '<path d="M2.89 3.75 L13.31 3.75 M5.75 3.75 L5.75 12.31 M10.25 3.75 L10.25 10.68 A1.63 1.63 0 0 0 13.31 11.29"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** Pi (Text). Outline and Solid, drawn at 20 px and fitted to 16. */
export function PiIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
