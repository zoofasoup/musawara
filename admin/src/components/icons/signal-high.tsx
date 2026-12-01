import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M3.75 16.5 L3.76 16.5 M8 16.5 L8 13.25 M12 16.5 L12 10 M17 16.5 L17 6.75"/>';
const o16 = '<path d="M2.85 13.2 L2.85 13.2 M6.25 13.2 L6.25 10.6 M9.75 13.2 L9.75 8 M13.25 13.2 L13.25 5.4"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** Signal high (Data). Outline and Solid, drawn at 20 px and fitted to 16. */
export function SignalHighIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
