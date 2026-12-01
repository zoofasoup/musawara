import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M8.2 2 L11.8 2 C17.12 2 18 2.90 18 8.38 L18 9.35 C18 14.19 17.23 15 12.57 15 L7.73 15 A1.71 1.71 0 0 0 6.67 15.36 L4.57 16.99 A1.58 1.58 0 0 1 2 15.74 L2 8.38 C2 2.90 2.88 2 8.2 2 Z"/><path d="M10 4.94 L10 9.05 M8 7 L12 7 M8 12 L12 12"/>';
const s20 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="20" height="20" stroke="none"><rect width="20" height="20" fill="#fff"/><path d="M10 4.94 L10 9.05 M8 7 L12 7 M8 12 L12 12" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></mask><g mask="url(#__ID__0)"><path d="M8.2 2 L11.8 2 C17.12 2 18 2.90 18 8.38 L18 9.35 C18 14.19 17.23 15 12.57 15 L7.73 15 A1.71 1.71 0 0 0 6.67 15.36 L4.57 16.99 A1.58 1.58 0 0 1 2 15.74 L2 8.38 C2 2.90 2.88 2 8.2 2 Z" fill="currentColor"/></g>';
const o16 = '<path d="M6.78 1.75 L9.6 1.75 C13.59 1.75 14.25 2.38 14.25 6.35 L14.25 7.13 C14.25 11.07 13.67 11.75 10.17 11.75 L6.40 11.75 A1.36 1.36 0 0 0 5.55 12.03 L3.83 13.34 A1.27 1.27 0 0 1 1.75 12.34 L1.75 6.35 C1.75 2.38 2.46 1.75 6.78 1.75 Z"/><path d="M8.25 3.80 L8.25 6.89 M6.62 5.25 L9.75 5.25 M6.62 9.25 L9.75 9.25"/>';
const s16 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16" stroke="none"><rect width="16" height="16" fill="#fff"/><path d="M8.25 3.80 L8.25 6.89 M6.62 5.25 L9.75 5.25 M6.62 9.25 L9.75 9.25" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></mask><g mask="url(#__ID__0)"><path d="M6.78 1.75 L9.6 1.75 C13.59 1.75 14.25 2.38 14.25 6.35 L14.25 7.13 C14.25 11.07 13.67 11.75 10.17 11.75 L6.40 11.75 A1.36 1.36 0 0 0 5.55 12.03 L3.83 13.34 A1.27 1.27 0 0 1 1.75 12.34 L1.75 6.35 C1.75 2.38 2.46 1.75 6.78 1.75 Z" fill="currentColor"/></g>';
const data = { o20, s20: s20, o16, s16: s16 };

/** Message square diff (Communication). Outline and Solid, drawn at 20 px and fitted to 16. */
export function MessageSquareDiffIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
