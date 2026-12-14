import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M7 13.5 A5.5 5.5 0 0 1 13 13.5"/><circle cx="10" cy="16.25" r="1.15" fill="currentColor" stroke="none"/>';
const o16 = '<path d="M5.6 10.8 A4.4 4.4 0 0 1 10.4 10.8"/><circle cx="8" cy="13" r="1" fill="currentColor" stroke="none"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** Wifi low (Devices). Outline and Solid, drawn at 20 px and fitted to 16. */
export function WifiLowIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
