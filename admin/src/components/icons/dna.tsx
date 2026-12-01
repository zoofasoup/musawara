import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M2.60 13.57 C4.13 10.51 7.45 10.51 10 10 C12.55 9.49 15.86 9.49 17.39 6.43 M6.43 17.39 C9.49 15.86 9.49 12.55 10 10 C10.51 7.45 10.51 4.13 13.57 2.60 M12.80 3.62 L16.37 7.19 M11.17 5.86 L14.13 8.82 M5.86 11.17 L8.82 14.13 M3.62 12.80 L7.19 16.37"/>';
const o16 = '<path d="M2.08 10.85 C3.30 8.40 5.96 8.40 8 8 C10.04 7.59 12.69 7.59 13.91 5.14 M5.14 13.91 C7.59 12.69 7.59 10.04 8 8 C8.40 5.96 8.40 3.30 10.85 2.08 M10.24 2.9 L13.1 5.75 M8.93 4.69 L11.30 7.06 M4.69 8.93 L7.06 11.30 M2.9 10.24 L5.75 13.1"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** Dna (Health). Outline and Solid, drawn at 20 px and fitted to 16. */
export function DnaIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
