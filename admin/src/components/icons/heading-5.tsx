import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M3 4.5 L3 16 M11 4.5 L11 16 M3 10.5 L11 10.5 M17.5 10 L14 10 L14 12 L15.75 12 A2 1.87 0 0 1 15.75 16 L14 16"/>';
const o16 = '<path d="M2.75 3.35 L2.75 12.75 M8.25 3.35 L8.25 12.75 M2.75 8.25 L8.25 8.25 M13.55 7.75 L10.75 7.75 L10.75 9.75 L12.15 9.75 A1.6 1.5 0 0 1 12.15 12.75 L10.75 12.75"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** Heading 5 (Text). Outline and Solid, drawn at 20 px and fitted to 16. */
export function Heading5Icon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
