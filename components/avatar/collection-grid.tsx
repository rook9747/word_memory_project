"use client";

import { cn } from "cn";
import { BackgroundArt } from "@/components/avatar/background-art";
import { CharacterThumb, RarityBadge } from "@/components/avatar/character-thumb";
import { DanceThumb } from "@/components/avatar/dance-thumb";
import { Pager } from "@/components/common/pager";
import { COLLECTION_PAGE_SIZE } from "@/lib/constants";
import type { Item } from "@/lib/types";
import { t } from "@/lib/i18n";

/** 도감 칸 하나: 그림 · 이름 · 등급. 아직 없는 것은 흑백이지만 눌러서 미리 볼 수 있다 */
function CollectionCard({
  item,
  has,
  selected,
  onPick,
}: {
  item: Item;
  has: boolean;
  selected: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={onPick}
      className={cn(
        "relative flex flex-col items-center gap-1.5 rounded-xl border-2 p-2 text-center transition-colors",
        selected ? "border-primary bg-primary-soft" : "border-border hover:bg-surface-subtle",
      )}
    >
      {/* 그림 칸 높이는 고정: 캐릭터는 64px 미리보기라 칸이 넓어져도 더 키우지 않고, 12칸이 페이지 화살표까지 한 화면에 들어오게 */}
      {item.slot === "background" ? (
        <span aria-hidden className={cn("relative h-20 w-full overflow-hidden rounded-lg sm:h-24", !has && "opacity-50 grayscale")}>
          <BackgroundArt assetKey={item.asset_key} className="absolute inset-0 size-full" />
        </span>
      ) : item.slot === "dance" ? (
        <DanceThumb assetKey={item.asset_key} className={cn("h-20 w-full rounded-lg sm:h-24", !has && "opacity-50 grayscale")} />
      ) : (
        <CharacterThumb
          assetKey={item.asset_key}
          className={cn("h-20 w-full rounded-lg bg-surface-subtle p-1.5 sm:h-24", !has && "opacity-50 grayscale")}
        />
      )}
      <span className={cn("line-clamp-1 text-xs font-semibold", has ? "text-ink" : "text-ink-subtle")}>{item.name}</span>
      <RarityBadge rarity={item.rarity} />
      {selected && <span className="sr-only">{t("지금 쓰는 중")}</span>}
      {!has && <span className="sr-only">{t("아직 없음")}</span>}
    </button>
  );
}

/** 도감 칸 목록(캐릭터 · 배경 · 춤): 한 쪽에 12칸, 넘치면 아래 페이지 화살표로 넘긴다 */
export function CollectionGrid({
  items,
  owned,
  selected,
  page,
  onPageChange,
  onPick,
}: {
  items: Item[];
  owned: ReadonlySet<string>;
  /** 지금 쓰는 것(대표 캐릭터 · 배경)의 asset_key: 파란 테두리 */
  selected: string | null;
  /** 1부터. 창에서 넘긴 칸이 있는 쪽으로 맞추려고 바깥에서 들고 있다 */
  page: number;
  onPageChange: (page: number) => void;
  onPick: (item: Item) => void;
}) {
  const pageCount = Math.max(1, Math.ceil(items.length / COLLECTION_PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const shown = items.slice((current - 1) * COLLECTION_PAGE_SIZE, current * COLLECTION_PAGE_SIZE);
  // 빈 자리도 채워(아래 넘김 줄 자리도 남겨) 탭 · 쪽 · 거르기를 바꿔도 칸 묶음 높이가 같게 한다
  const fillers = items.length > 0 ? COLLECTION_PAGE_SIZE - shown.length : 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {shown.map((item) => {
          const has = owned.has(item.id);
          return (
            <CollectionCard
              key={item.id}
              item={item}
              has={has}
              selected={has && selected === item.asset_key}
              onPick={() => onPick(item)}
            />
          );
        })}
        {Array.from({ length: fillers }, (_, index) => (
          <div key={`empty-${index}`} aria-hidden className="invisible">
            <CollectionCard item={items[0]} has={false} selected={false} onPick={() => {}} />
          </div>
        ))}
      </div>
      {/* 쪽이 하나뿐이면 넘김 줄은 없지만 그 자리(높이)는 남긴다 */}
      <div className="min-h-10">
        <Pager page={current} pageCount={pageCount} onPageChange={onPageChange} />
      </div>
    </div>
  );
}
