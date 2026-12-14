import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M8.28 2 L11.92 2 C17.14 2 18 2.85 18 8.07 L18 11.71 C18 17.10 17.14 18 11.92 18 L8.28 18 C2.89 18 2 17.10 2 11.71 L2 8.07 C2 2.85 2.89 2 8.28 2 Z"/><path d="M7.21 12.78 L12.39 7.61 M8.36 7 L10.91 7 C12.06 7 13 7.93 13 9.08 L13 11.63"/>';
const s20 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="20" height="20" stroke="none"><rect width="20" height="20" fill="#fff"/><path d="M7.21 12.78 L12.39 7.61 M8.36 7 L10.91 7 C12.06 7 13 7.93 13 9.08 L13 11.63" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></mask><g mask="url(#__ID__0)"><path d="M8.28 2 L11.92 2 C17.14 2 18 2.85 18 8.07 L18 11.71 C18 17.10 17.14 18 11.92 18 L8.28 18 C2.89 18 2 17.10 2 11.71 L2 8.07 C2 2.85 2.89 2 8.28 2 Z" fill="currentColor"/></g>';
const o16 = '<path d="M6.60 1.75 L9.42 1.75 C13.56 1.75 14.25 2.43 14.25 6.57 L14.25 9.39 C14.25 13.56 13.56 14.25 9.42 14.25 L6.60 14.25 C2.43 14.25 1.75 13.56 1.75 9.39 L1.75 6.57 C1.75 2.43 2.43 1.75 6.60 1.75 Z"/><path d="M5.77 10.22 L9.77 6.22 M6.67 5.75 L8.63 5.75 C9.52 5.75 10.25 6.47 10.25 7.36 L10.25 9.32"/>';
const s16 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16" stroke="none"><rect width="16" height="16" fill="#fff"/><path d="M5.77 10.22 L9.77 6.22 M6.67 5.75 L8.63 5.75 C9.52 5.75 10.25 6.47 10.25 7.36 L10.25 9.32" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></mask><g mask="url(#__ID__0)"><path d="M6.60 1.75 L9.42 1.75 C13.56 1.75 14.25 2.43 14.25 6.57 L14.25 9.39 C14.25 13.56 13.56 14.25 9.42 14.25 L6.60 14.25 C2.43 14.25 1.75 13.56 1.75 9.39 L1.75 6.57 C1.75 2.43 2.43 1.75 6.60 1.75 Z" fill="currentColor"/></g>';
const data = { o20, s20: s20, o16, s16: s16 };

/** Square arrow up right (Arrows). Outline and Solid, drawn at 20 px and fitted to 16. */
export function SquareArrowUpRightIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
