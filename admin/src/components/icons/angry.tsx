import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M2 10 A8 8 0 1 0 18 10 A8 8 0 1 0 2 10 Z"/><path d="M5.86 7.24 L8.89 8.62 M14.13 7.24 L11.10 8.62 M6.69 14.41 C7.40 12.92 8.62 12.20 10 12.20 C11.37 12.20 12.59 12.92 13.31 14.41"/>';
const s20 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="20" height="20" stroke="none"><rect width="20" height="20" fill="#fff"/><path d="M5.86 7.24 L8.89 8.62 M14.13 7.24 L11.10 8.62 M6.69 14.41 C7.40 12.92 8.62 12.20 10 12.20 C11.37 12.20 12.59 12.92 13.31 14.41" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></mask><g mask="url(#__ID__0)"><path d="M2 10 A8 8 0 1 0 18 10 A8 8 0 1 0 2 10 Z" fill="currentColor"/></g>';
const o16 = '<path d="M1.6 8 A6.4 6.4 0 1 0 14.4 8 A6.4 6.4 0 1 0 1.6 8 Z"/><path d="M4.69 5.79 L7.11 6.89 M11.31 5.79 L8.88 6.89 M5.35 11.53 C5.92 10.33 6.89 9.76 8 9.76 C9.10 9.76 10.07 10.33 10.64 11.53"/>';
const s16 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16" stroke="none"><rect width="16" height="16" fill="#fff"/><path d="M4.69 5.79 L7.11 6.89 M11.31 5.79 L8.88 6.89 M5.35 11.53 C5.92 10.33 6.89 9.76 8 9.76 C9.10 9.76 10.07 10.33 10.64 11.53" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></mask><g mask="url(#__ID__0)"><path d="M1.6 8 A6.4 6.4 0 1 0 14.4 8 A6.4 6.4 0 1 0 1.6 8 Z" fill="currentColor"/></g>';
const data = { o20, s20: s20, o16, s16: s16 };

/** Angry (People). Outline and Solid, drawn at 20 px and fitted to 16. */
export function AngryIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
