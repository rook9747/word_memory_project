"use client";

import { PageBreadcrumb } from "@/components/layout/page-breadcrumb";
import { cn } from "cn";
import { ArrowRight, CircleCheck, PackageOpen, UserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CharacterThumb } from "@/components/avatar/character-thumb";
import { ChestCard } from "@/components/avatar/chest-card";
import { DrawOverlay, useCharacterDraw } from "@/components/avatar/draw-overlay";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/page-state";
import { ShopSwitch } from "@/components/shop/shop-switch";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useAvatarCatalog } from "@/hooks/use-avatar-catalog";
import { boxOdds, boxSlot, isOnSale, itemsOfSlot, parseAvatarConfig } from "@/lib/avatar";
import { BREADCRUMB_LABELS, BOX_MILEAGE_GOAL, ITEM_SLOT_LABELS, SHOP_SLOTS, type ShopSlot } from "@/lib/constants";
import type { AvatarCatalog } from "@/lib/data";
import { formatNumber } from "@/lib/format";
import type { Box } from "@/lib/types";

/** 위쪽 줄: 상점 고르기 · 분류 · 확정 상자 마일리지 */
function ShopBar({
  category,
  onCategory,
  mileage,
  busy,
  onClaim,
}: {
  category: ShopSlot;
  onCategory: (slot: ShopSlot) => void;
  mileage: number;
  busy: boolean;
  onClaim: (() => void) | null;
}) {
  const filled = Math.min(mileage, BOX_MILEAGE_GOAL);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <ShopSwitch />
        <span aria-hidden className="h-5 w-px bg-border" />
        <div className="flex items-center gap-1.5">
          {SHOP_SLOTS.map((slot) => (
            <button
              key={slot}
              type="button"
              aria-pressed={category === slot}
              onClick={() => onCategory(slot)}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors",
                category === slot
                  ? "border-ink bg-ink text-on-primary"
                  : "border-border bg-surface text-ink-muted hover:text-ink",
              )}
            >
              {ITEM_SLOT_LABELS[slot]}
            </button>
          ))}
        </div>
      </div>
      <div
        title={`코인으로 뽑을 때마다 1칸씩 차고, ${BOX_MILEAGE_GOAL}칸이 차면 최고급 보물상자를 한 번 무료로 열 수 있어요.`}
        className={cn(
          "flex w-full items-center gap-2.5 rounded-full border border-border bg-surface pl-4 sm:w-auto sm:gap-3",
          onClaim ? "py-1.5 pr-1.5" : "py-2 pr-4",
        )}
      >
        <span className="shrink-0 text-xs font-bold text-primary">확정 상자 마일리지</span>
        <div
          role="progressbar"
          aria-label="확정 상자 마일리지"
          aria-valuemin={0}
          aria-valuemax={BOX_MILEAGE_GOAL}
          aria-valuenow={filled}
          aria-valuetext={`${mileage} / ${BOX_MILEAGE_GOAL}`}
          className="h-2 min-w-8 flex-1 overflow-hidden rounded-full bg-surface-subtle sm:w-24 sm:flex-none"
        >
          <div className="h-full rounded-full bg-primary" style={{ width: `${(filled / BOX_MILEAGE_GOAL) * 100}%` }} />
        </div>
        {/* 10을 넘게 쌓인 마일리지도 숫자는 그대로: 막대만 꽉 차고, 무료로 열면 10 줄어든 것이 보인다 */}
        <span className="shrink-0 text-xs font-bold text-ink tabular-nums">
          {mileage} / {BOX_MILEAGE_GOAL}
        </span>
        {onClaim && (
          <Button size="xs" className="rounded-full px-3" disabled={busy} onClick={onClaim}>
            무료로 열기
          </Button>
        )}
      </div>
    </div>
  );
}

const NO_REPEAT: Record<ShopSlot, string> = {
  character: "가진 캐릭터는 다시 나오지 않아요.",
  background: "가진 배경은 다시 나오지 않아요.",
  dance: "가진 춤은 다시 나오지 않아요.",
};

/** 아래 줄: 왼쪽 안내 한 줄 · 오른쪽 도감 알약(모은 수는 모든 분류를 합쳐, 눌러서 /shop/collection 도감으로) */
function CollectionBar({
  catalog,
  category,
  character,
}: {
  catalog: AvatarCatalog;
  category: ShopSlot;
  character: string | null;
}) {
  const owned = catalog.items.filter((item) => catalog.owned.has(item.id)).length;
  const current = itemsOfSlot(catalog.items, "character").find((item) => item.asset_key === character);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="flex items-center gap-1.5 text-xs text-ink-muted">
        <CircleCheck className="size-4 shrink-0 text-primary" aria-hidden />
        {NO_REPEAT[category]}
      </p>
      <Link
        href="/shop/collection"
        className="ml-auto flex items-center gap-2.5 rounded-full border border-border bg-surface py-1.5 pr-4 pl-1.5 text-xs transition-colors hover:bg-surface-subtle"
      >
        <span className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-coin-soft text-coin-ink">
          {current ? (
            <CharacterThumb assetKey={current.asset_key} className="size-6" />
          ) : (
            <UserRound className="size-4" aria-hidden />
          )}
        </span>
        <span className="font-extrabold text-ink">도감</span>
        <span className="rounded-full bg-primary-soft px-2 py-0.5 font-bold text-primary tabular-nums">
          {formatNumber(owned)} / {formatNumber(catalog.items.length)}
        </span>
        {current && (
          <span className="hidden text-ink-muted sm:inline">
            <span aria-hidden>· </span>대표: <span className="font-bold text-ink">{current.name}</span>
          </span>
        )}
        <span className="flex items-center gap-0.5 font-bold text-primary">
          보기
          <ArrowRight className="size-3.5" aria-hidden />
        </span>
      </Link>
    </div>
  );
}

export function ShopView() {
  const { profile } = useAuth();
  const { catalog, loading, error, reload, addOwned } = useAvatarCatalog();
  const draw = useCharacterDraw((result) => addOwned(result.item_id));
  const [category, setCategory] = useState<ShopSlot>("character");
  if (!profile) return null;

  const heading = (
    <>
      <PageBreadcrumb items={[{ label: BREADCRUMB_LABELS.shop }]} />
      <h1 className="sr-only">상점</h1>
    </>
  );
  if (loading) {
    return (
      <>
        {heading}
        <LoadingState />
      </>
    );
  }
  if (error || !catalog) {
    return (
      <>
        {heading}
        <ErrorState onRetry={() => void reload()} />
      </>
    );
  }
  const boxes = catalog.boxes.filter(isOnSale);
  if (boxes.length === 0) {
    return (
      <>
        {heading}
        <EmptyState icon={PackageOpen} title="지금은 열 수 있는 상자가 없어요" />
      </>
    );
  }

  const remainingIn = (box: Box) => boxOdds(box, catalog.items, catalog.owned).remaining.length;
  // 마일리지가 다 차면 최고급 상자를 무료로 연다 (더 나올 캐릭터가 있을 때만)
  const premium = boxes.find((box) => box.tier === "premium");
  const claimable = premium && profile.box_mileage >= BOX_MILEAGE_GOAL && remainingIn(premium) > 0 ? premium : null;
  const shown = boxes.filter((box) => boxSlot(box, catalog.items) === category);

  return (
    <>
      {heading}
      <div className="flex flex-col gap-6">
        <ShopBar
          category={category}
          onCategory={setCategory}
          mileage={profile.box_mileage}
          busy={draw.drawing}
          onClaim={claimable && (() => void draw.draw(claimable, { useMileage: true }))}
        />
        {shown.length === 0 ? (
          <EmptyState icon={PackageOpen} title="지금은 열 수 있는 상자가 없어요" />
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            {shown.map((box) => (
              // 상자가 하나뿐인 분류(배경)는 캐릭터 상자와 같은 크기로 가운데 칸에
              <ChestCard
                key={box.key}
                box={box}
                catalog={catalog}
                coins={profile.coins}
                busy={draw.drawing}
                drawing={draw.drawing && draw.box?.key === box.key}
                onDraw={() => void draw.draw(box)}
                className={shown.length === 1 ? "lg:col-start-2" : undefined}
              />
            ))}
          </div>
        )}
        <CollectionBar
          catalog={catalog}
          category={category}
          character={parseAvatarConfig(profile.avatar_config).character}
        />
      </div>
      <DrawOverlay state={draw} remaining={draw.box ? remainingIn(draw.box) : 0} />
    </>
  );
}
