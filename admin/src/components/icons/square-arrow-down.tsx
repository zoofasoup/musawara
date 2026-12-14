import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M8.2 2 L11.8 2 C17.12 2 18 2.88 18 8.2 L18 11.8 C18 17.12 17.12 18 11.8 18 L8.2 18 C2.88 18 2 17.12 2 11.8 L2 8.2 C2 2.88 2.88 2 8.2 2 Z"/><path d="M10 6.28 L10 12.81 M6.57 10.28 L8.45 12.17 C9.31 13.02 10.69 13.02 11.54 12.17 L13.42 10.28"/>';
const s20 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="20" height="20" stroke="none"><rect width="20" height="20" fill="#fff"/><path d="M10 6.28 L10 12.81 M6.57 10.28 L8.45 12.17 C9.31 13.02 10.69 13.02 11.54 12.17 L13.42 10.28" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></mask><g mask="url(#__ID__0)"><path d="M8.2 2 L11.8 2 C17.12 2 18 2.88 18 8.2 L18 11.8 C18 17.12 17.12 18 11.8 18 L8.2 18 C2.88 18 2 17.12 2 11.8 L2 8.2 C2 2.88 2.88 2 8.2 2 Z" fill="currentColor"/></g>';
const o16 = '<path d="M6.78 1.75 L9.6 1.75 C13.59 1.75 14.25 2.43 14.25 6.59 L14.25 9.40 C14.25 13.56 13.59 14.25 9.6 14.25 L6.78 14.25 C2.46 14.25 1.75 13.56 1.75 9.40 L1.75 6.59 C1.75 2.43 2.46 1.75 6.78 1.75 Z"/><path d="M8.25 5.09 L8.25 10.19 M5.46 8.22 L6.99 9.69 C7.68 10.36 8.76 10.36 9.40 9.69 L10.82 8.22"/>';
const s16 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16" stroke="none"><rect width="16" height="16" fill="#fff"/><path d="M8.25 5.09 L8.25 10.19 M5.46 8.22 L6.99 9.69 C7.68 10.36 8.76 10.36 9.40 9.69 L10.82 8.22" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></mask><g mask="url(#__ID__0)"><path d="M6.78 1.75 L9.6 1.75 C13.59 1.75 14.25 2.43 14.25 6.59 L14.25 9.40 C14.25 13.56 13.59 14.25 9.6 14.25 L6.78 14.25 C2.46 14.25 1.75 13.56 1.75 9.40 L1.75 6.59 C1.75 2.43 2.46 1.75 6.78 1.75 Z" fill="currentColor"/></g>';
const data = { o20, s20: s20, o16, s16: s16 };

/** Square arrow down (Arrows). Outline and Solid, drawn at 20 px and fitted to 16. */
export function SquareArrowDownIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
