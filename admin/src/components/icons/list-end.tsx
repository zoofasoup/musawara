import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M2.72 5 L12.41 5 M2.72 10 L12.41 10 M2.72 15 L8.07 15 M17 5 L17 13 A2.04 2.04 0 0 1 14.96 15 L11.86 15 M13.17 13.25 L12.19 14.21 C11.75 14.64 11.75 15.36 12.19 15.80 L13.17 16.78"/>';
const o16 = '<path d="M2.32 3.75 L10.07 3.75 M2.32 8.25 L10.07 8.25 M2.32 12.25 L6.61 12.25 M13.75 3.75 L13.75 10.65 A1.63 1.63 0 0 1 12.11 12.25 L9.63 12.25 M10.69 10.85 L9.90 11.62 C9.55 11.96 9.55 12.53 9.90 12.89 L10.69 13.67"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** List end (Text). Outline and Solid, drawn at 20 px and fitted to 16. */
export function ListEndIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
