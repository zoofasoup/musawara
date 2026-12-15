// Named icons used by the shared kit and navigation, drawn with Hairline Icons (./icons, MIT).
import { BuildingIcon } from "./icons/building";
import { CameraIcon } from "./icons/camera";
import { ChartSplineIcon } from "./icons/chart-spline";
import { CheckIcon } from "./icons/check";
import { ChevronDownIcon } from "./icons/chevron-down";
import { CircleCheckIcon } from "./icons/circle-check";
import { CircleXIcon } from "./icons/circle-x";
import { ClockIcon } from "./icons/clock";
import { ColumnsIcon } from "./icons/columns";
import { CopyIcon } from "./icons/copy";
import { CreditCardIcon } from "./icons/credit-card";
import { DatabaseIcon } from "./icons/database";
import { EyeIcon } from "./icons/eye";
import { EyeOffIcon } from "./icons/eye-off";
import { MoonIcon } from "./icons/moon";
import { SunIcon } from "./icons/sun";
import { HomeIcon } from "./icons/home";
import { ImageIcon } from "./icons/image";
import { InfoIcon } from "./icons/info";
import { KeyIcon } from "./icons/key";
import { LinkIcon } from "./icons/link";
import { MailIcon } from "./icons/mail";
import { MenuIcon } from "./icons/menu";
import { PlusIcon } from "./icons/plus";
import { RefreshIcon } from "./icons/refresh";
import { ShieldIcon } from "./icons/shield";
import { SlidersVerticalIcon } from "./icons/sliders-vertical";
import { TagIcon } from "./icons/tag";
import { PencilIcon } from "./icons/pencil";
import { MoreIcon } from "./icons/more";
import { XIcon } from "./icons/x";
import { TrashIcon } from "./icons/trash";
import { UserIcon } from "./icons/user";
import { UsersIcon } from "./icons/users";
import { WarningIcon } from "./icons/warning";

const ICONS = {
  key: KeyIcon,
  users: UsersIcon,
  user: UserIcon,
  building: BuildingIcon,
  chart: ChartSplineIcon,
  refresh: RefreshIcon,
  clock: ClockIcon,
  check: CheckIcon,
  checkCircle: CircleCheckIcon,
  alert: WarningIcon,
  xCircle: CircleXIcon,
  copy: CopyIcon,
  camera: CameraIcon,
  trash: TrashIcon,
  plus: PlusIcon,
  chevronDown: ChevronDownIcon,
  eye: EyeIcon,
  eyeOff: EyeOffIcon,
  moon: MoonIcon,
  sun: SunIcon,
  info: InfoIcon,
  database: DatabaseIcon,
  mail: MailIcon,
  shield: ShieldIcon,
  menu: MenuIcon,
  home: HomeIcon,
  board: ColumnsIcon,
  spend: CreditCardIcon,
  tag: TagIcon,
  image: ImageIcon,
  sliders: SlidersVerticalIcon,
  link: LinkIcon,
  pencil: PencilIcon,
  more: MoreIcon,
  x: XIcon,
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, className = "h-4 w-4" }: { name: IconName; className?: string }) {
  const Glyph = ICONS[name];
  const m = /(?:^|\s)(?:size|h)-(\d+(?:\.\d+)?)(?:\s|$)/.exec(className);
  return <Glyph size={m ? Number(m[1]) * 4 : 16} className={`shrink-0 ${className}`} />;
}
