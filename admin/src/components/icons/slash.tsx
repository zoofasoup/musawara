import { HairlineIcon, type IconProps } from './icon-base';

const o20 = '<path d="M17.02 2.98 L2.98 17.02"/>';
const o16 = '<path d="M13.61 2.38 L2.38 13.61"/>';
const data = { o20, s20: o20, o16, s16: o16 };

/** Slash (Text). Outline and Solid, drawn at 20 px and fitted to 16. */
export function SlashIcon(props: IconProps) {
  return <HairlineIcon {...props} data={data} />;
}
