import { XP_TIERS } from "@/lib/constants";

type Tier = (typeof XP_TIERS)[number];

/** XP로 지금 티어 · 다음 티어 · 다음 티어까지 채운 비율(0~1, 최고 티어면 1) */
export function tierOf(xp: number): { tier: Tier; next: Tier | null; progress: number } {
  const index = XP_TIERS.findLastIndex((tier) => xp >= tier.minXp);
  const tier = XP_TIERS[Math.max(index, 0)];
  const next = XP_TIERS[index + 1] ?? null;
  const progress = next ? (xp - tier.minXp) / (next.minXp - tier.minXp) : 1;
  return { tier, next, progress };
}
