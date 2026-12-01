import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M4.25 4 L15.75 4 A2.25 2.25 0 0 1 18 6 L18 13.75 A2.25 2.25 0 0 1 15.75 16 L4.25 16 A2.25 2.25 0 0 1 2 13.75 L2 6 A2.25 2.25 0 0 1 4.25 4 Z"/><path d="M2 8 L12.5 8 A1.5 1.5 0 0 1 14 9.5 L14 16 M10 8 L10 16"/>';
const s20 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="20" height="20" stroke="none"><rect width="20" height="20" fill="#fff"/><path d="M0.5 8 L12.5 8 A1.5 1.5 0 0 1 14 9.5 L14 17.5 M10 8 L10 17.5" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></mask><g mask="url(#__ID__0)"><path d="M4.25 4 L15.75 4 A2.25 2.25 0 0 1 18 6 L18 13.75 A2.25 2.25 0 0 1 15.75 16 L4.25 16 A2.25 2.25 0 0 1 2 13.75 L2 6 A2.25 2.25 0 0 1 4.25 4 Z" fill="currentColor"/></g>';
const o16 = '<path d="M3.57 3.25 L12.56 3.25 A1.8 1.8 0 0 1 14.25 5 L14.25 11.42 A1.8 1.8 0 0 1 12.56 13.25 L3.57 13.25 A1.8 1.8 0 0 1 1.75 11.42 L1.75 5 A1.8 1.8 0 0 1 3.57 3.25 Z"/><path d="M1.75 6.75 L10.12 6.75 A1.2 1.2 0 0 1 11.25 7.96 L11.25 13.25 M8.25 6.75 L8.25 13.25"/>';
const s16 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16" stroke="none"><rect width="16" height="16" fill="#fff"/><path d="M0.55 6.75 L10.12 6.75 A1.2 1.2 0 0 1 11.25 7.96 L11.25 14.45 M8.25 6.75 L8.25 14.45" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></mask><g mask="url(#__ID__0)"><path d="M3.57 3.25 L12.56 3.25 A1.8 1.8 0 0 1 14.25 5 L14.25 11.42 A1.8 1.8 0 0 1 12.56 13.25 L3.57 13.25 A1.8 1.8 0 0 1 1.75 11.42 L1.75 5 A1.8 1.8 0 0 1 3.57 3.25 Z" fill="currentColor"/></g>';
const data = { o20, s20: s20, o16, s16: s16 };

/** Proportions (Design). Outline and Solid, drawn at 20 px and fitted to 16. */
export function ProportionsIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
