import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M3.92 5.92 L11.71 13.71 C11.91 13.91 11.91 14.24 11.71 14.44 L8.43 17.72 C8.27 17.88 8 17.77 8 17.54 L8 2.45 C8 2.22 8.27 2.11 8.43 2.27 L11.71 5.55 C11.91 5.75 11.91 6.08 11.71 6.28 L3.92 14.08 M14.12 7.70 A4.08 4.08 0 0 1 14.12 12.29 M16.92 5.92 A6.63 6.63 0 0 1 16.92 14.08"/>';
const o16 = '<path d="M2.98 4.73 L9.22 10.97 C9.38 11.13 9.38 11.39 9.22 11.55 L6.59 14.18 C6.47 14.30 6.25 14.21 6.25 14.03 L6.25 1.96 C6.25 1.78 6.47 1.69 6.59 1.82 L9.22 4.44 C9.38 4.60 9.38 4.86 9.22 5.02 L2.98 11.26 M11.14 6.16 A3.26 3.26 0 0 1 11.14 9.83 M13.39 4.73 A5.30 5.30 0 0 1 13.39 11.26"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** Bluetooth searching (Devices). Outline and Solid, drawn at 20 px and fitted to 16. */
export function BluetoothSearchingIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
