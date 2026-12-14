import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M3.11 4 L17.39 4 M3.11 10 L6.68 10 M3.11 15 L6.68 15 M11.02 15.76 A3.57 3.57 0 1 0 10.51 11 M10 8.57 L10 10.5 C10 10.77 10.34 11 10.76 11 L12.80 11"/>';
const o16 = '<path d="M2.24 3.75 L13.66 3.75 M2.24 7.75 L5.09 7.75 M2.24 12.25 L5.09 12.25 M8.56 12.86 A2.85 2.85 0 1 0 8.15 9.25 M7.75 6.79 L7.75 8.5 C7.75 8.91 8.02 9.25 8.36 9.25 L9.99 9.25"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** List restart (Text). Outline and Solid, drawn at 20 px and fitted to 16. */
export function ListRestartIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
