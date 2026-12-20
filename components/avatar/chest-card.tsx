import { cn } from "cn";
import { CircleDollarSign, Gift, LoaderCircle } from "lucide-react";
import { Fragment } from "react";
import { Button } from "@/components/ui/button";
import { boxOdds, boxSlot } from "@/lib/avatar";
import {
  BOX_TIER_LABELS,
  CHEST_COLORS,
  ITEM_RARITIES,
  ITEM_RARITY_LABELS,
  type BoxTier,
  type ItemSlot,
} from "@/lib/constants";
import type { AvatarCatalog } from "@/lib/data";
import { formatNumber } from "@/lib/format";
import type { Box } from "@/lib/types";
import { t } from "@/lib/i18n";

const formatOdds = (percent: number) => `${Number(percent.toFixed(1))}%`;
const EMPTY_TEXT: Record<ItemSlot, string> = {
  character: t("더 나올 캐릭터가 없어요"),
  background: t("더 나올 배경이 없어요"),
  dance: t("더 나올 춤이 없어요"),
};

// 단계별 카드 모양 (상점 시안): 기본 · 파란 테두리 · 어두운 최고급
const TIER_STYLES: Record<
  BoxTier,
  { card: string; badge: string; muted: string; stage: string; button: string; icon: string }
> = {
  basic: {
    card: "border border-border bg-surface text-ink",
    badge: "py-0.5 text-xs font-bold text-ink-subtle",
    muted: "text-ink-muted",
    stage: "border-border bg-canvas",
    button: "",
    icon: "text-coin",
  },
  plus: {
    // 두꺼운 테두리는 안쪽 링으로: 카드 높이가 다른 상자와 같아야 분류를 바꿀 때 아래 줄이 움직이지 않는다
    card: "border border-primary bg-surface text-ink ring-1 ring-primary ring-inset",
    badge: "rounded-full bg-primary-soft px-3 py-0.5 text-xs font-extrabold text-primary",
    muted: "text-ink-muted",
    stage: "border-primary/15 bg-primary-soft/60",
    button: "",
    icon: "text-coin",
  },
  premium: {
    card: "border border-legendary-card bg-legendary-bg text-on-primary",
    badge: "rounded-full bg-coin px-3 py-0.5 text-xs font-extrabold text-on-coin",
    muted: "text-legendary-muted",
    stage: "border-on-primary/10 bg-legendary-card",
    button: "bg-coin text-on-coin hover:bg-coin/90",
    icon: "text-coin-ink dark:text-on-coin",
  },
};

// 상자 그림의 자물쇠 · 보석: 단계가 오를수록 조금씩 크다
const LOCKS: Record<BoxTier, { x: number; y: number; width: number; height: number; rx: number; stroke: string }> = {
  basic: { x: 47, y: 31, width: 16, height: 18, rx: 3, stroke: "#92400e" },
  plus: { x: 46, y: 30, width: 18, height: 20, rx: 4, stroke: "#1e2540" },
  premium: { x: 45, y: 29, width: 20, height: 22, rx: 4, stroke: "#f59e0b" },
};
const GEMS: Record<BoxTier, string | null> = {
  basic: null,
  plus: "55,34 59,40 55,46 51,40",
  premium: "55,34 60,40 55,46 50,40",
};

function ChestArt({ tier, className }: { tier: BoxTier; className?: string }) {
  const colors = CHEST_COLORS[tier];
  const gem = GEMS[tier];
  return (
    <svg viewBox="0 0 110 90" aria-hidden className={className}>
      <rect x={15} y={36} width={80} height={44} rx={8} fill={colors.body} />
      <path d="M13 36 C13 14, 97 14, 97 36 Z" fill={colors.lid} />
      <rect x={15} y={34} width={80} height={6} fill={colors.band} />
      <rect {...LOCKS[tier]} fill={colors.lock} strokeWidth={2} />
      {gem && colors.gem && <polygon points={gem} fill={colors.gem} />}
    </svg>
  );
}

/** 보물상자 카드: 단계 · 이름 · 등급별 확률 한 줄 · 상자 그림 · 뽑기 버튼 */
export function ChestCard({
  box,
  catalog,
  coins,
  busy,
  drawing,
  onDraw,
  className,
}: {
  box: Box;
  catalog: AvatarCatalog;
  coins: number;
  /** 어느 상자든 뽑는 중이면 모든 버튼을 막는다 */
  busy: boolean;
  /** 이 상자를 뽑는 중 */
  drawing: boolean;
  onDraw: () => void;
  className?: string;
}) {
  const { remaining, odds } = boxOdds(box, catalog.items, catalog.owned);
  const slot = boxSlot(box, catalog.items);
  const empty = remaining.length === 0;
  const hasCharacter = catalog.items.some((item) => item.slot === "character" && catalog.owned.has(item.id));
  // 가진 캐릭터가 없으면 캐릭터 기본 상자 첫 뽑기는 무료, 춤 상자는 열 수 없다 (open_box와 같은 조건)
  const free = box.tier === "basic" && box.pool_key === "character" && !hasCharacter;
  const needsCharacter = box.pool_key === "dance" && !hasCharacter;
  const shortage = free ? 0 : box.price - coins;
  const style = TIER_STYLES[box.tier];
  const rates = ITEM_RARITIES.filter((rarity) => odds[rarity] > 0);
  const Icon = drawing ? LoaderCircle : free ? Gift : CircleDollarSign;

  return (
    <article
      className={cn("flex flex-col justify-between gap-6 rounded-2xl px-6 pt-6 pb-8 sm:px-7 sm:pt-7", style.card, className)}
    >
      <div className="flex flex-col items-center gap-2 text-center">
        <span className={style.badge}>{BOX_TIER_LABELS[box.tier]}</span>
        <h2 className="text-xl font-extrabold">{box.name}</h2>
        {/* 등급이 넷이면 두 줄이 되므로 '등급 확률'은 끊지 않고 줄 길이를 맞추며, 카드 셋의 높이를 맞추려고 두 줄 자리를 둔다 */}
        <p className={cn("text-xs text-balance tabular-nums lg:min-h-8", style.muted)}>
          {empty
            ? EMPTY_TEXT[slot]
            : rates.map((rarity, index) => (
                <Fragment key={rarity}>
                  {index > 0 && " "}
                  <span className="whitespace-nowrap">
                    {ITEM_RARITY_LABELS[rarity]} {formatOdds(odds[rarity])}
                    {index < rates.length - 1 && " ·"}
                  </span>
                </Fragment>
              ))}
        </p>
      </div>
      <div className={cn("flex items-center justify-center rounded-2xl border py-10", style.stage)}>
        <ChestArt tier={box.tier} className="h-28 w-32" />
      </div>
      <div className="relative">
        <Button
          size="lg"
          variant={box.tier === "basic" ? "secondary" : "default"}
          className={cn("h-12 w-full font-extrabold", style.button)}
          disabled={empty || needsCharacter || shortage > 0 || busy}
          onClick={onDraw}
        >
          <Icon data-icon="inline-start" className={cn("size-5", style.icon, drawing && "animate-spin")} aria-hidden />
          <span className="tabular-nums">
            {drawing
              ? t("뽑는 중…")
              : empty
                ? t("모두 모았어요")
                : free
                  ? t("무료로 뽑기")
                  : t("{0} 코인 뽑기", { 0: formatNumber(box.price) })}
          </span>
        </Button>
        {/* 카드 아래 여백에 띄워, 이 줄이 있든 없든 카드 셋의 상자 · 버튼 위치가 같게 */}
        {!empty && (needsCharacter || shortage > 0) && (
          <p className={cn("absolute inset-x-0 top-full mt-1.5 text-center text-xs font-semibold tabular-nums", style.muted)}>
            {needsCharacter ? t("캐릭터가 있어야 열 수 있어요") : t("{0}코인 더 필요해요", { 0: formatNumber(shortage) })}
          </p>
        )}
      </div>
    </article>
  );
}
