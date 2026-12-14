import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M4.93 3 L15.06 3 A2.93 2.93 0 0 1 18 5.36 L18 14.63 A2.93 2.93 0 0 1 15.06 17 L4.93 17 A2.93 2.93 0 0 1 2 14.63 L2 5.36 A2.93 2.93 0 0 1 4.93 3 Z"/><path d="M2 7 L18 7 M2 13 L18 13"/>';
const s20 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="20" height="20" stroke="none"><rect width="20" height="20" fill="#fff"/><path d="M0.4 7 L19.6 7 M0.4 13 L19.6 13" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></mask><g mask="url(#__ID__0)"><path d="M4.93 3 L15.06 3 A2.93 2.93 0 0 1 18 5.36 L18 14.63 A2.93 2.93 0 0 1 15.06 17 L4.93 17 A2.93 2.93 0 0 1 2 14.63 L2 5.36 A2.93 2.93 0 0 1 4.93 3 Z" fill="currentColor"/></g>';
const o16 = '<path d="M4.04 2.25 L11.95 2.25 A2.34 2.34 0 0 1 14.25 4.32 L14.25 11.68 A2.34 2.34 0 0 1 11.95 13.75 L4.04 13.75 A2.34 2.34 0 0 1 1.75 11.68 L1.75 4.32 A2.34 2.34 0 0 1 4.04 2.25 Z"/><path d="M1.75 5.75 L14.25 5.75 M1.75 10.25 L14.25 10.25"/>';
const s16 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16" stroke="none"><rect width="16" height="16" fill="#fff"/><path d="M0.47 5.75 L15.53 5.75 M0.47 10.25 L15.53 10.25" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></mask><g mask="url(#__ID__0)"><path d="M4.04 2.25 L11.95 2.25 A2.34 2.34 0 0 1 14.25 4.32 L14.25 11.68 A2.34 2.34 0 0 1 11.95 13.75 L4.04 13.75 A2.34 2.34 0 0 1 1.75 11.68 L1.75 4.32 A2.34 2.34 0 0 1 4.04 2.25 Z" fill="currentColor"/></g>';
const data = { o20, s20: s20, o16, s16: s16 };

/** Rows 3 (Interface). Outline and Solid, drawn at 20 px and fitted to 16. */
export function Rows3Icon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
