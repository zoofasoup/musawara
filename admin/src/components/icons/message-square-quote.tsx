import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M8.60 2 L12.13 2 C17.17 2 18 2.88 18 8.31 L18 9.3 C18 14.19 17.28 15 12.88 15 L8.10 15 A1.71 1.71 0 0 0 6.98 15.36 L4.73 16.99 A1.58 1.58 0 0 1 2 15.74 L2 8.31 C2 2.88 2.93 2 8.60 2 Z"/><path d="M7.17 6 L9 6 L9 8.4 C9 9.78 8.08 10.74 6.87 11.1 M12.33 6 L14 6 L14 8.4 C14 9.78 13.16 10.74 12.05 11.1"/>';
const s20 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="20" height="20" stroke="none"><rect width="20" height="20" fill="#fff"/><path d="M7.17 6 L9 6 L9 8.4 C9 9.78 8.08 10.74 6.87 11.1 M12.33 6 L14 6 L14 8.4 C14 9.78 13.16 10.74 12.05 11.1" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></mask><g mask="url(#__ID__0)"><path d="M8.60 2 L12.13 2 C17.17 2 18 2.88 18 8.31 L18 9.3 C18 14.19 17.28 15 12.88 15 L8.10 15 A1.71 1.71 0 0 0 6.98 15.36 L4.73 16.99 A1.58 1.58 0 0 1 2 15.74 L2 8.31 C2 2.88 2.93 2 8.60 2 Z" fill="currentColor"/></g>';
const o16 = '<path d="M6.46 1.75 L9.26 1.75 C13.53 1.75 14.25 2.41 14.25 6.54 L14.25 7.31 C14.25 11.12 13.62 11.75 9.86 11.75 L6.11 11.75 A1.36 1.36 0 0 0 5.31 12.03 L3.70 13.34 A1.27 1.27 0 0 1 1.75 12.34 L1.75 6.54 C1.75 2.41 2.42 1.75 6.46 1.75 Z"/><path d="M5.44 4.75 L6.75 4.75 L6.75 6.61 C6.75 7.69 6.09 8.43 5.22 8.71 M9.41 4.75 L10.75 4.75 L10.75 6.61 C10.75 7.69 10.08 8.43 9.19 8.71"/>';
const s16 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16" stroke="none"><rect width="16" height="16" fill="#fff"/><path d="M5.44 4.75 L6.75 4.75 L6.75 6.61 C6.75 7.69 6.09 8.43 5.22 8.71 M9.41 4.75 L10.75 4.75 L10.75 6.61 C10.75 7.69 10.08 8.43 9.19 8.71" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></mask><g mask="url(#__ID__0)"><path d="M6.46 1.75 L9.26 1.75 C13.53 1.75 14.25 2.41 14.25 6.54 L14.25 7.31 C14.25 11.12 13.62 11.75 9.86 11.75 L6.11 11.75 A1.36 1.36 0 0 0 5.31 12.03 L3.70 13.34 A1.27 1.27 0 0 1 1.75 12.34 L1.75 6.54 C1.75 2.41 2.42 1.75 6.46 1.75 Z" fill="currentColor"/></g>';
const data = { o20, s20: s20, o16, s16: s16 };

/** Message square quote (Communication). Outline and Solid, drawn at 20 px and fitted to 16. */
export function MessageSquareQuoteIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
