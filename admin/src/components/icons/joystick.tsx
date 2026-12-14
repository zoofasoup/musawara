import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M4 13 L15.86 13 A2.13 2.13 0 0 1 18 15.22 L18 15.77 A2.13 2.13 0 0 1 15.86 18 L4 18 A2.13 2.13 0 0 1 2 15.77 L2 15.22 A2.13 2.13 0 0 1 4 13 Z"/><path d="M5 13 L5 10.86 M10 13 L10 7.93"/><circle cx="10" cy="5.26" r="2.82"/>';
const s20 = '<path d="M4 13 L15.86 13 A2.13 2.13 0 0 1 18 15.22 L18 15.77 A2.13 2.13 0 0 1 15.86 18 L4 18 A2.13 2.13 0 0 1 2 15.77 L2 15.22 A2.13 2.13 0 0 1 4 13 Z" fill="currentColor"/><path d="M5 13 L5 10.86 M10 13 L10 7.93"/><circle cx="10" cy="5.26" r="2.82" fill="currentColor"/>';
const o16 = '<path d="M3.41 10.25 L12.65 10.25 A1.70 1.70 0 0 1 14.25 12.02 L14.25 12.47 A1.70 1.70 0 0 1 12.65 14.25 L3.41 14.25 A1.70 1.70 0 0 1 1.75 12.47 L1.75 12.02 A1.70 1.70 0 0 1 3.41 10.25 Z"/><path d="M4.25 10.25 L4.25 8.54 M8.25 10.25 L8.25 6.19"/><circle cx="8.25" cy="4.06" r="2.26"/>';
const s16 = '<path d="M3.41 10.25 L12.65 10.25 A1.70 1.70 0 0 1 14.25 12.02 L14.25 12.47 A1.70 1.70 0 0 1 12.65 14.25 L3.41 14.25 A1.70 1.70 0 0 1 1.75 12.47 L1.75 12.02 A1.70 1.70 0 0 1 3.41 10.25 Z" fill="currentColor"/><path d="M4.25 10.25 L4.25 8.54 M8.25 10.25 L8.25 6.19"/><circle cx="8.25" cy="4.06" r="2.26" fill="currentColor"/>';
const data = { o20, s20: s20, o16, s16: s16 };

/** Joystick (Devices). Outline and Solid, drawn at 20 px and fitted to 16. */
export function JoystickIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
