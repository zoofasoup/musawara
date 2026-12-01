import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M4.57 6 L15.42 6 A2.48 2.48 0 0 1 18 8.25 L18 11.75 A2.48 2.48 0 0 1 15.42 14 L4.57 14 A2.48 2.48 0 0 1 2 11.75 L2 8.25 A2.48 2.48 0 0 1 4.57 6 Z"/><path d="M4 2 L16 2 M4 18 L16 18"/>';
const s20 = '<path d="M4.57 6 L15.42 6 A2.48 2.48 0 0 1 18 8.25 L18 11.75 A2.48 2.48 0 0 1 15.42 14 L4.57 14 A2.48 2.48 0 0 1 2 11.75 L2 8.25 A2.48 2.48 0 0 1 4.57 6 Z" fill="currentColor"/><path d="M4 2 L16 2 M4 18 L16 18"/>';
const o16 = '<path d="M3.75 4.25 L12.24 4.25 A1.98 1.98 0 0 1 14.25 6.35 L14.25 9.64 A1.98 1.98 0 0 1 12.24 11.75 L3.75 11.75 A1.98 1.98 0 0 1 1.75 9.64 L1.75 6.35 A1.98 1.98 0 0 1 3.75 4.25 Z"/><path d="M3.31 1.75 L12.68 1.75 M3.31 14.25 L12.68 14.25"/>';
const s16 = '<path d="M3.75 4.25 L12.24 4.25 A1.98 1.98 0 0 1 14.25 6.35 L14.25 9.64 A1.98 1.98 0 0 1 12.24 11.75 L3.75 11.75 A1.98 1.98 0 0 1 1.75 9.64 L1.75 6.35 A1.98 1.98 0 0 1 3.75 4.25 Z" fill="currentColor"/><path d="M3.31 1.75 L12.68 1.75 M3.31 14.25 L12.68 14.25"/>';
const data = { o20, s20: s20, o16, s16: s16 };

/** Gallery vertical (Interface). Outline and Solid, drawn at 20 px and fitted to 16. */
export function GalleryVerticalIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
