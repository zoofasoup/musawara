import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M4.75 10.5 A8.5 8.5 0 0 1 15.25 10.5 M7 13.5 A5.5 5.5 0 0 1 13 13.5"/><circle cx="10" cy="16.25" r="1.15" fill="currentColor" stroke="none"/>';
const o16 = '<path d="M3.8 8.4 A6.8 6.8 0 0 1 12.2 8.4 M5.6 10.8 A4.4 4.4 0 0 1 10.4 10.8"/><circle cx="8" cy="13" r="1" fill="currentColor" stroke="none"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** Wifi high (Devices). Outline and Solid, drawn at 20 px and fitted to 16. */
export function WifiHighIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
