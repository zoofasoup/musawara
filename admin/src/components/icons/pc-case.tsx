import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M8.22 2 L11.77 2 C15.4 2 16 2.58 16 6.11 L16 13.89 C16 17.41 15.4 18 11.77 18 L8.22 18 C4.6 18 4 17.41 4 13.89 L4 6.11 C4 2.58 4.6 2 8.22 2 Z"/><path d="M7.27 6 L12.72 6 M7.27 9 L12.72 9"/><circle cx="12.45" cy="13.76" r="1.13" fill="currentColor" stroke="none"/>';
const s20 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="20" height="20" stroke="none"><rect width="20" height="20" fill="#fff"/><path d="M7.27 6 L12.72 6 M7.27 9 L12.72 9" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="12.45" cy="13.76" r="1.13" fill="#000"/></mask><g mask="url(#__ID__0)"><path d="M8.22 2 L11.77 2 C15.4 2 16 2.58 16 6.11 L16 13.89 C16 17.41 15.4 18 11.77 18 L8.22 18 C4.6 18 4 17.41 4 13.89 L4 6.11 C4 2.58 4.6 2 8.22 2 Z" fill="currentColor"/></g>';
const o16 = '<path d="M6.59 1.75 L9.40 1.75 C12.27 1.75 12.75 2.19 12.75 4.84 L12.75 11.05 C12.75 13.79 12.27 14.25 9.40 14.25 L6.59 14.25 C3.72 14.25 3.25 13.79 3.25 11.05 L3.25 4.84 C3.25 2.19 3.72 1.75 6.59 1.75 Z"/><path d="M5.84 4.75 L10.15 4.75 M5.84 7.25 L10.15 7.25"/><circle cx="9.94" cy="10.95" r="1" fill="currentColor" stroke="none"/>';
const s16 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16" stroke="none"><rect width="16" height="16" fill="#fff"/><path d="M5.84 4.75 L10.15 4.75 M5.84 7.25 L10.15 7.25" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="9.94" cy="10.95" r="1" fill="#000"/></mask><g mask="url(#__ID__0)"><path d="M6.59 1.75 L9.40 1.75 C12.27 1.75 12.75 2.19 12.75 4.84 L12.75 11.05 C12.75 13.79 12.27 14.25 9.40 14.25 L6.59 14.25 C3.72 14.25 3.25 13.79 3.25 11.05 L3.25 4.84 C3.25 2.19 3.72 1.75 6.59 1.75 Z" fill="currentColor"/></g>';
const data = { o20, s20: s20, o16, s16: s16 };

/** Pc case (Devices). Outline and Solid, drawn at 20 px and fitted to 16. */
export function PcCaseIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
