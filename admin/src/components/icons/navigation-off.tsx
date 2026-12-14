import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M7.08 7.08 L3.36 8.71 C2.95 8.88 2.98 9.47 3.40 9.60 L8.18 11.13 C8.51 11.24 8.76 11.49 8.86 11.81 L10.39 16.59 C10.52 17.01 11.11 17.04 11.28 16.63 L12.91 12.91 M14.57 9.58 L17.29 3.35 C17.47 2.94 17.05 2.52 16.64 2.70 L10.41 5.42 M1.94 1.94 L18.06 18.06"/>';
const s20 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="20" height="20" stroke="none"><rect width="20" height="20" fill="#fff"/><path d="M1.94 1.94 L18.06 18.06" stroke="#000" stroke-width="4.05" stroke-linecap="round" stroke-linejoin="round" fill="none"/></mask><g mask="url(#__ID__0)"><path d="M16.50 5.07 L12.05 14.95 A1.19 1.19 0 0 1 9.82 14.83 L8.82 11.68 A0.78 0.78 0 0 0 8.31 11.17 L5.16 10.17 A1.19 1.19 0 0 1 5.04 7.94 L14.92 3.49 A1.19 1.19 0 0 1 16.50 5.07 Z" fill="currentColor"/></g><path d="M1.94 1.94 L18.06 18.06"/>';
const o16 = '<path d="M5.67 5.67 L2.68 6.97 C2.36 7.11 2.38 7.57 2.72 7.68 L6.55 8.90 C6.80 8.99 7.00 9.19 7.09 9.44 L8.31 13.27 C8.42 13.61 8.88 13.63 9.02 13.31 L10.33 10.33 M11.66 7.66 L13.83 2.68 C13.98 2.35 13.64 2.02 13.31 2.16 L8.33 4.33 M1.55 1.55 L14.44 14.44"/>';
const s16 = '<mask id="__ID__0" maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16" stroke="none"><rect width="16" height="16" fill="#fff"/><path d="M1.55 1.55 L14.44 14.44" stroke="#000" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/></mask><g mask="url(#__ID__0)"><path d="M13.20 4.06 L9.64 11.96 A0.95 0.95 0 0 1 7.86 11.86 L7.05 9.34 A0.62 0.62 0 0 0 6.65 8.94 L4.13 8.13 A0.95 0.95 0 0 1 4.03 6.35 L11.94 2.79 A0.95 0.95 0 0 1 13.20 4.06 Z" fill="currentColor"/></g><path d="M1.55 1.55 L14.44 14.44"/>';
const data = { o20, s20: s20, o16, s16: s16 };

/** Navigation off (Navigation). Outline and Solid, drawn at 20 px and fitted to 16. */
export function NavigationOffIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
