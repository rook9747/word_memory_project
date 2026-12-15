import { cn } from "cn";
import { Award, Gem, Medal, type LucideIcon } from "lucide-react";
import type { XpTier } from "@/lib/constants";
import { tierOf } from "@/lib/rank";

export const TIER_STYLES: Record<XpTier, { icon: LucideIcon; tone: string }> = {
  bronze: { icon: Medal, tone: "bg-streak-soft text-streak" },
  silver: { icon: Medal, tone: "bg-surface-subtle text-ink-muted" },
  gold: { icon: Medal, tone: "bg-coin-soft text-coin-ink" },
  platinum: { icon: Award, tone: "bg-xp-soft text-xp-ink" },
  diamond: { icon: Gem, tone: "bg-epic-soft text-epic-ink" },
};

/** XP로 정한 티어 배지(아이콘 + 이름) */
export function TierBadge({ xp, large = false }: { xp: number; large?: boolean }) {
  const { tier } = tierOf(xp);
  const { icon: Icon, tone } = TIER_STYLES[tier.key];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full font-bold",
        large ? "px-3 py-1.5 text-sm" : "px-2 py-0.5 text-[11px]",
        tone,
      )}
    >
      <Icon className={large ? "size-4" : "size-3"} aria-hidden />
      {tier.label}
    </span>
  );
}
