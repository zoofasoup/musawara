import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M4 5.5 L6.71 8.37 C7.43 9.14 7.43 10.35 6.71 11.12 L4 14 M15.5 5.5 L12.79 8.37 C12.06 9.14 12.06 10.35 12.79 11.12 L15.5 14"/>';
const o16 = '<path d="M3.2 4.4 L5.36 6.70 C5.94 7.31 5.94 8.28 5.36 8.89 L3.2 11.2 M12.4 4.4 L10.23 6.70 C9.65 7.31 9.65 8.28 10.23 8.89 L12.4 11.2"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** Chevrons right left (Arrows). Outline and Solid, drawn at 20 px and fitted to 16. */
export function ChevronsRightLeftIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
