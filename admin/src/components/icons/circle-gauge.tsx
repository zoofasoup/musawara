import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M17.26 6.61 A8.01 8.01 0 1 1 13.38 2.73"/><circle cx="10" cy="10" r="1.93"/><path d="M11.38 8.61 L16.63 3.36"/>';
const s20 = '<path d="M17.26 6.61 A8.01 8.01 0 1 1 13.38 2.73"/><circle cx="10" cy="10" r="2.04" fill="currentColor"/><path d="M11.38 8.61 L16.63 3.36"/>';
const o16 = '<path d="M13.81 5.28 A6.41 6.41 0 1 1 10.71 2.18"/><circle cx="8" cy="8" r="1.54"/><path d="M9.10 6.89 L13.30 2.69"/>';
const s16 = '<path d="M13.81 5.28 A6.41 6.41 0 1 1 10.71 2.18"/><circle cx="8" cy="8" r="1.63" fill="currentColor"/><path d="M9.10 6.89 L13.30 2.69"/>';
const data = { o20, s20: s20, o16, s16: s16 };

/** Circle gauge (Data). Outline and Solid, drawn at 20 px and fitted to 16. */
export function CircleGaugeIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
