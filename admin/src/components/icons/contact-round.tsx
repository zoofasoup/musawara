import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M7.65 4 L12.35 4 C16.34 4 17 4.69 17 8.91 L17 13.08 C17 17.30 16.34 18 12.35 18 L7.65 18 C3.66 18 3 17.30 3 13.08 L3 8.91 C3 4.69 3.66 4 7.65 4 Z"/><path d="M7 1.90 L7 4 M13 1.90 L13 4"/><circle cx="10" cy="9.81" r="2.62"/><path d="M5.5 18 A4.98 3.93 0 0 1 14.5 18"/>';
const s20 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="20" height="20" stroke="none"><rect width="20" height="20" fill="#fff"/><circle cx="10" cy="9.81" r="2.62" fill="#000"/><path d="M5.5 18 A4.98 3.93 0 0 1 14.5 18" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></mask><g mask="url(#__ID__0)"><path d="M7.65 4 L12.35 4 C16.34 4 17 4.69 17 8.91 L17 13.08 C17 17.30 16.34 18 12.35 18 L7.65 18 C3.66 18 3 17.30 3 13.08 L3 8.91 C3 4.69 3.66 4 7.65 4 Z" fill="currentColor"/></g><path d="M7 1.90 L7 4 M13 1.90 L13 4"/>';
const o16 = '<path d="M5.84 3.25 L10.15 3.25 C13.25 3.25 13.75 3.79 13.75 7.11 L13.75 10.39 C13.75 13.70 13.25 14.25 10.15 14.25 L5.84 14.25 C2.74 14.25 2.25 13.70 2.25 10.39 L2.25 7.11 C2.25 3.79 2.74 3.25 5.84 3.25 Z"/><path d="M5.25 1.57 L5.25 3.25 M10.75 1.57 L10.75 3.25"/><circle cx="8" cy="7.81" r="2.09"/><path d="M4.12 14.25 A3.98 3.14 0 0 1 11.87 14.25"/>';
const s16 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16" stroke="none"><rect width="16" height="16" fill="#fff"/><circle cx="8" cy="7.81" r="2.09" fill="#000"/><path d="M4.12 14.25 A3.98 3.14 0 0 1 11.87 14.25" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></mask><g mask="url(#__ID__0)"><path d="M5.84 3.25 L10.15 3.25 C13.25 3.25 13.75 3.79 13.75 7.11 L13.75 10.39 C13.75 13.70 13.25 14.25 10.15 14.25 L5.84 14.25 C2.74 14.25 2.25 13.70 2.25 10.39 L2.25 7.11 C2.25 3.79 2.74 3.25 5.84 3.25 Z" fill="currentColor"/></g><path d="M5.25 1.57 L5.25 3.25 M10.75 1.57 L10.75 3.25"/>';
const data = { o20, s20: s20, o16, s16: s16 };

/** Contact round (People). Outline and Solid, drawn at 20 px and fitted to 16. */
export function ContactRoundIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
