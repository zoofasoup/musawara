import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M3 4 L3 16 M11 4 L11 16 M3 10 L11 10 M17.25 9.5 C15 9.5 14 11 14 14"/><circle cx="16" cy="14" r="2"/>';
const o16 = '<path d="M2.75 3.45 L2.75 13.05 M8.25 3.45 L8.25 13.05 M2.75 8.25 L8.25 8.25 M13.25 7.85 C11.45 7.85 10.65 9.05 10.65 11.45"/><circle cx="12.25" cy="11.45" r="1.6"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** Heading 6 (Text). Outline and Solid, drawn at 20 px and fitted to 16. */
export function Heading6Icon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
