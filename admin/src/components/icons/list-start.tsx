import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M2.72 5 L8.07 5 M2.72 10 L12.41 10 M2.72 15 L12.41 15 M17 15 L17 7 A2.04 2.04 0 0 0 14.96 5 L11.86 5 M13.17 3.21 L12.19 4.19 C11.75 4.64 11.75 5.35 12.19 5.78 L13.17 6.75"/>';
const o16 = '<path d="M2.32 3.75 L6.61 3.75 M2.32 8.25 L10.07 8.25 M2.32 12.25 L10.07 12.25 M13.75 12.25 L13.75 5.55 A1.63 1.63 0 0 0 12.11 3.75 L9.63 3.75 M10.69 2.32 L9.90 3.10 C9.55 3.46 9.55 4.06 9.90 4.45 L10.69 5.32"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** List start (Text). Outline and Solid, drawn at 20 px and fitted to 16. */
export function ListStartIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
