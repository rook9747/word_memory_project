import { cn } from "cn";
import {
  ArrowUpDown,
  Bot,
  Disc3,
  Hand,
  PersonStanding,
  Rabbit,
  RotateCw,
  Star,
  WavesHorizontal,
  Wind,
  type LucideIcon,
} from "lucide-react";
import { isDanceKey, type DanceKey } from "@/lib/dances";

const ICONS: Record<DanceKey, LucideIcon> = {
  "dance-bounce": ArrowUpDown,
  "dance-sway": Wind,
  "dance-clap": Hand,
  "dance-hop": Rabbit,
  "dance-robot": Bot,
  "dance-wave": WavesHorizontal,
  "dance-spin": RotateCw,
  "dance-superstar": Star,
};

/** 목록용 춤 그림: 춤마다 아이콘 하나 (null인 춤 없음은 서 있는 사람, 모르는 춤은 음반) */
export function DanceThumb({ assetKey, className }: { assetKey: string | null; className?: string }) {
  const Icon = assetKey === null ? PersonStanding : isDanceKey(assetKey) ? ICONS[assetKey] : Disc3;
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center bg-primary-soft text-primary", className)}>
      <Icon className="size-8 sm:size-10" strokeWidth={1.75} />
    </span>
  );
}
