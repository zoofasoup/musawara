import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<circle cx="3.5" cy="16.25" r="1.15" fill="currentColor" stroke="none"/>';
const o16 = '<circle cx="2.8" cy="13" r="1" fill="currentColor" stroke="none"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** Signal zero (Data). Outline and Solid, drawn at 20 px and fitted to 16. */
export function SignalZeroIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
