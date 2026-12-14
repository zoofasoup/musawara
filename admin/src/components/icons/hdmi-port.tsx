import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M3.54 6 L16.45 6 A1.54 1.54 0 0 1 18 7.6 L18 10.73 A1.29 1.29 0 0 1 17.62 11.61 L15.61 13.56 A1.54 1.54 0 0 1 14.52 14 L5.48 14 A1.54 1.54 0 0 1 4.38 13.56 L2.37 11.61 A1.29 1.29 0 0 1 2 10.73 L2 7.6 A1.54 1.54 0 0 1 3.54 6 Z"/><path d="M6.38 10 L13.61 10"/>';
const s20 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="20" height="20" stroke="none"><rect width="20" height="20" fill="#fff"/><path d="M6.38 10 L13.61 10" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></mask><g mask="url(#__ID__0)"><path d="M3.54 6 L16.45 6 A1.54 1.54 0 0 1 18 7.6 L18 10.73 A1.29 1.29 0 0 1 17.62 11.61 L15.61 13.56 A1.54 1.54 0 0 1 14.52 14 L5.48 14 A1.54 1.54 0 0 1 4.38 13.56 L2.37 11.61 A1.29 1.29 0 0 1 2 10.73 L2 7.6 A1.54 1.54 0 0 1 3.54 6 Z" fill="currentColor"/></g>';
const o16 = '<path d="M2.96 4.75 L13.04 4.75 A1.23 1.23 0 0 1 14.25 6.15 L14.25 8.79 A1.03 1.03 0 0 1 13.95 9.46 L12.38 10.92 A1.23 1.23 0 0 1 11.53 11.25 L4.46 11.25 A1.23 1.23 0 0 1 3.61 10.92 L2.04 9.46 A1.03 1.03 0 0 1 1.75 8.79 L1.75 6.15 A1.23 1.23 0 0 1 2.96 4.75 Z"/><path d="M5.17 8.25 L10.82 8.25"/>';
const s16 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16" stroke="none"><rect width="16" height="16" fill="#fff"/><path d="M5.17 8.25 L10.82 8.25" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></mask><g mask="url(#__ID__0)"><path d="M2.96 4.75 L13.04 4.75 A1.23 1.23 0 0 1 14.25 6.15 L14.25 8.79 A1.03 1.03 0 0 1 13.95 9.46 L12.38 10.92 A1.23 1.23 0 0 1 11.53 11.25 L4.46 11.25 A1.23 1.23 0 0 1 3.61 10.92 L2.04 9.46 A1.03 1.03 0 0 1 1.75 8.79 L1.75 6.15 A1.23 1.23 0 0 1 2.96 4.75 Z" fill="currentColor"/></g>';
const data = { o20, s20: s20, o16, s16: s16 };

/** Hdmi port (Devices). Outline and Solid, drawn at 20 px and fitted to 16. */
export function HdmiPortIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
