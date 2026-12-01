import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M4.5 5 L15.5 5 A2.5 2.5 0 0 1 18 7.63 L18 12.36 A2.5 2.5 0 0 1 15.5 15 L4.5 15 A2.5 2.5 0 0 1 2 12.36 L2 7.63 A2.5 2.5 0 0 1 4.5 5 Z"/><circle cx="6.25" cy="10" r="1.05" fill="currentColor" stroke="none"/><circle cx="10" cy="10" r="1.05" fill="currentColor" stroke="none"/><circle cx="13.75" cy="10" r="1.05" fill="currentColor" stroke="none"/>';
const s20 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="20" height="20" stroke="none"><rect width="20" height="20" fill="#fff"/><circle cx="6.25" cy="10" r="1.05" fill="#000"/><circle cx="10" cy="10" r="1.05" fill="#000"/><circle cx="13.75" cy="10" r="1.05" fill="#000"/></mask><g mask="url(#__ID__0)"><path d="M4.5 5 L15.5 5 A2.5 2.5 0 0 1 18 7.63 L18 12.36 A2.5 2.5 0 0 1 15.5 15 L4.5 15 A2.5 2.5 0 0 1 2 12.36 L2 7.63 A2.5 2.5 0 0 1 4.5 5 Z" fill="currentColor"/></g>';
const o16 = '<path d="M3.70 4.25 L12.29 4.25 A2 2 0 0 1 14.25 6.22 L14.25 9.77 A2 2 0 0 1 12.29 11.75 L3.70 11.75 A2 2 0 0 1 1.75 9.77 L1.75 6.22 A2 2 0 0 1 3.70 4.25 Z"/><circle cx="5.07" cy="8" r="1" fill="currentColor" stroke="none"/><circle cx="8" cy="8" r="1" fill="currentColor" stroke="none"/><circle cx="10.93" cy="8" r="1" fill="currentColor" stroke="none"/>';
const s16 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16" stroke="none"><rect width="16" height="16" fill="#fff"/><circle cx="5.07" cy="8" r="1" fill="#000"/><circle cx="8" cy="8" r="1" fill="#000"/><circle cx="10.93" cy="8" r="1" fill="#000"/></mask><g mask="url(#__ID__0)"><path d="M3.70 4.25 L12.29 4.25 A2 2 0 0 1 14.25 6.22 L14.25 9.77 A2 2 0 0 1 12.29 11.75 L3.70 11.75 A2 2 0 0 1 1.75 9.77 L1.75 6.22 A2 2 0 0 1 3.70 4.25 Z" fill="currentColor"/></g>';
const data = { o20, s20: s20, o16, s16: s16 };

/** Rectangle ellipsis (Interface). Outline and Solid, drawn at 20 px and fitted to 16. */
export function RectangleEllipsisIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
