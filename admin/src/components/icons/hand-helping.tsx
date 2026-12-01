import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M2.25 11.92 L6.75 16.25 M3.25 12.61 L7.5 8.5 A1.75 1.75 0 0 1 8.75 8 L11 8 A1.5 1.5 0 0 1 11 11 L9.25 11 M6 15.5 L7.25 14.5 A2 2 0 0 1 8.5 14 L11.5 14 A3 3 0 0 0 13.6 13.21 L17.15 10 A1.45 1.45 0 0 0 15.1 7.95 L12.35 10.5"/>';
const o16 = '<path d="M1.8 9.17 L5.4 13.05 M2.6 9.86 L6 6.58 A1.4 1.4 0 0 1 7 6.25 L8.8 6.25 A1.2 1.2 0 0 1 8.8 8.25 L7.4 8.25 M4.8 12.45 L5.8 11.65 A1.6 1.6 0 0 1 6.8 11.25 L9.2 11.25 A2.4 2.4 0 0 0 10.88 10.46 L13.72 7.58 A1.16 1.16 0 0 0 12.08 6.21 L9.88 7.91"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** Hand helping (People). Outline and Solid, drawn at 20 px and fitted to 16. */
export function HandHelpingIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
