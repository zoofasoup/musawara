import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M5 3 L5 16.20 M2.4 13.70 L4.45 15.96 C4.74 16.28 5.25 16.28 5.54 15.96 L7.6 13.70 M12.02 3 L15.76 3 C16.11 3 16.29 3.42 16.05 3.68 L12.66 7.31 C12.42 7.57 12.60 8 12.95 8 L16.7 8 M12.02 16.56 L13.96 12.46 C14.12 12.13 14.59 12.13 14.75 12.46 L16.7 16.56 M12.8 15 L15.92 15"/>';
const o16 = '<path d="M4.25 2.75 L4.25 13.21 M2.17 11.23 L3.81 13.02 C4.04 13.27 4.45 13.27 4.68 13.02 L6.33 11.23 M9.86 2.75 L12.86 2.75 C13.14 2.75 13.28 3.09 13.09 3.30 L10.38 6.19 C10.18 6.40 10.33 6.75 10.61 6.75 L13.61 6.75 M9.86 13.49 L11.42 10.25 C11.54 9.99 11.92 9.99 12.05 10.25 L13.61 13.49 M10.49 12.25 L12.98 12.25"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** Arrow down z a (Arrows). Outline and Solid, drawn at 20 px and fitted to 16. */
export function ArrowDownZAIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
