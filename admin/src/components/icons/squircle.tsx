import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M10 2 L10 2 C16.86 2 18 3.13 18 10 L18 10 C18 16.86 16.86 18 10 18 L10 18 C3.13 18 2 16.86 2 10 L2 10 C2 3.13 3.13 2 10 2 Z"/>';
const s20 = '<path d="M10 2 L10 2 C16.86 2 18 3.13 18 10 L18 10 C18 16.86 16.86 18 10 18 L10 18 C3.13 18 2 16.86 2 10 L2 10 C2 3.13 3.13 2 10 2 Z" fill="currentColor"/>';
const o16 = '<path d="M8 1.6 L8 1.6 C13.49 1.6 14.4 2.50 14.4 8 L14.4 8 C14.4 13.49 13.49 14.4 8 14.4 L8 14.4 C2.50 14.4 1.6 13.49 1.6 8 L1.6 8 C1.6 2.50 2.50 1.6 8 1.6 Z"/>';
const s16 = '<path d="M8 1.6 L8 1.6 C13.49 1.6 14.4 2.50 14.4 8 L14.4 8 C14.4 13.49 13.49 14.4 8 14.4 L8 14.4 C2.50 14.4 1.6 13.49 1.6 8 L1.6 8 C1.6 2.50 2.50 1.6 8 1.6 Z" fill="currentColor"/>';
const data = { o20, s20: s20, o16, s16: s16 };

/** Squircle (Design). Outline and Solid, drawn at 20 px and fitted to 16. */
export function SquircleIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
