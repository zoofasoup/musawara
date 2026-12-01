import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M4.75 7.5 A6 6 0 0 1 4.75 12.5 M7.75 5.75 A9.5 9.5 0 0 1 7.75 14.25 M10.75 4 A13 13 0 0 1 10.75 16 M13.75 2.5 A16.5 16.5 0 0 1 13.75 17.5"/>';
const o16 = '<path d="M3.8 6 A4.8 4.8 0 0 1 3.8 10 M6.2 4.6 A7.6 7.6 0 0 1 6.2 11.4 M8.6 3.2 A10.4 10.4 0 0 1 8.6 12.8 M11 2 A13.2 13.2 0 0 1 11 14"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** Nfc (Devices). Outline and Solid, drawn at 20 px and fitted to 16. */
export function NfcIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
