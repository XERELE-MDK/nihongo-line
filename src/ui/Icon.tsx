import {
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Eye,
  EyeOff,
  RefreshCw,
  Star,
  Undo2,
  UserRound,
  Volume2,
  X,
  type LucideIcon,
} from 'lucide-react';

const ICONS = {
  back: ChevronLeft,
  check: Check,
  close: X,
  hide: EyeOff,
  me: UserRound,
  next: ChevronRight,
  play: Volume2,
  rec: CircleDot,
  show: Eye,
  star: Star,
  sync: RefreshCw,
  undo: Undo2,
} satisfies Record<string, LucideIcon>;
export type IconName = keyof typeof ICONS;

export function Icon({ n, s = 24 }: { n: IconName; s?: number }) {
  const Glyph = ICONS[n];
  return <Glyph size={s} strokeWidth={2.25} className="flex-none" aria-hidden />;
}
