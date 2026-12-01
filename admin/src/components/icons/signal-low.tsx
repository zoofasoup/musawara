import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M3.75 16.5 L3.76 16.5 M8 16.5 L8 13.25"/>';
const o16 = '<path d="M2.85 13.2 L2.85 13.2 M6.25 13.2 L6.25 10.6"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** Signal low (Data). Outline and Solid, drawn at 20 px and fitted to 16. */
export function SignalLowIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
