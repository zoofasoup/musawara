import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M2.5 15.75 L5.94 5.61 C6.04 5.32 6.45 5.32 6.55 5.61 L10 15.75 M3.75 12 L8.75 12 M12.25 15.75 L14.40 10.08 C14.53 9.77 14.96 9.77 15.09 10.08 L17.25 15.75 M13.1 14 L16.4 14"/>';
const o16 = '<path d="M2 12.65 L4.75 4.64 C4.83 4.40 5.16 4.40 5.24 4.64 L8 12.65 M3 9.75 L7 9.75 M9.8 12.65 L11.52 8.21 C11.62 7.97 11.97 7.97 12.07 8.21 L13.8 12.65 M10.48 11.25 L13.12 11.25"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** A large small (Text). Outline and Solid, drawn at 20 px and fitted to 16. */
export function ALargeSmallIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
