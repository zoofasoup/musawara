import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M2 9.66 A8 8 0 1 0 18 9.66 A8 8 0 1 0 2 9.66 Z"/><path d="M6.13 8 L8.62 8 M11.37 8 L13.86 8 M6.41 13 L13.58 13"/>';
const s20 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="20" height="20" stroke="none"><rect width="20" height="20" fill="#fff"/><path d="M6.13 8 L8.62 8 M11.37 8 L13.86 8 M6.41 13 L13.58 13" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></mask><g mask="url(#__ID__0)"><path d="M2 9.66 A8 8 0 1 0 18 9.66 A8 8 0 1 0 2 9.66 Z" fill="currentColor"/></g>';
const o16 = '<path d="M1.6 8.08 A6.4 6.4 0 1 0 14.4 8.08 A6.4 6.4 0 1 0 1.6 8.08 Z"/><path d="M4.91 6.75 L6.89 6.75 M9.10 6.75 L11.09 6.75 M5.13 10.75 L10.86 10.75"/>';
const s16 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16" stroke="none"><rect width="16" height="16" fill="#fff"/><path d="M4.91 6.75 L6.89 6.75 M9.10 6.75 L11.09 6.75 M5.13 10.75 L10.86 10.75" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></mask><g mask="url(#__ID__0)"><path d="M1.6 8.08 A6.4 6.4 0 1 0 14.4 8.08 A6.4 6.4 0 1 0 1.6 8.08 Z" fill="currentColor"/></g>';
const data = { o20, s20: s20, o16, s16: s16 };

/** Annoyed (People). Outline and Solid, drawn at 20 px and fitted to 16. */
export function AnnoyedIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
