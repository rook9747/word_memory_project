"use client";

import { cn } from "cn";
import { Search, X } from "lucide-react";
import { SimpleSelect } from "@/components/common/simple-select";
import { ShopSwitch } from "@/components/shop/shop-switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DECK_SHOP_SORTS, DECK_SHOP_TABS, type DeckShopSort, type DeckShopTab } from "@/lib/constants";
import { formatNumber } from "@/lib/format";

const SORT_OPTIONS = DECK_SHOP_SORTS.map((sort) => ({ value: sort.key, label: sort.label }));

/** 덱 상점 위쪽 줄: 상점 고르기 · 전체/내가 올린 덱 탭 · 검색 · 정렬 */
export function DeckShopToolbar({
  tab,
  onTab,
  mineCount,
  query,
  onQuery,
  sort,
  onSort,
}: {
  tab: DeckShopTab;
  onTab: (tab: DeckShopTab) => void;
  /** 내가 올린 덱 수 (불러오기 전에는 null) */
  mineCount: number | null;
  query: string;
  onQuery: (query: string) => void;
  sort: DeckShopSort;
  onSort: (sort: DeckShopSort) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <ShopSwitch />
        <span aria-hidden className="h-5 w-px bg-border" />
        <div className="flex items-center gap-1.5">
          {DECK_SHOP_TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={tab === item.key}
              onClick={() => onTab(item.key)}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors",
                tab === item.key
                  ? "border-ink bg-ink text-on-primary"
                  : "border-border bg-surface text-ink-muted hover:text-ink",
              )}
            >
              {item.label}
              {item.key === "mine" && mineCount !== null && (
                <span className="ml-1 tabular-nums">{formatNumber(mineCount)}</span>
              )}
            </button>
          ))}
        </div>
      </div>
      <div className="flex w-full items-center gap-2 sm:w-auto">
        <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-subtle"
            aria-hidden
          />
          <Input
            type="text"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            onKeyDown={(event) => {
              // 한글 조합 중 Esc는 조합을 끝내는 데 쓰인다
              if (event.key === "Escape" && !event.nativeEvent.isComposing) onQuery("");
            }}
            placeholder="덱 · 판매자 검색"
            aria-label="덱 상점에서 제목 · 설명 · 판매자 검색"
            className="h-9 rounded-full bg-surface pr-9 pl-9"
          />
          {query && (
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => onQuery("")}
              aria-label="검색어 지우기"
              className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-full text-ink-muted"
            >
              <X />
            </Button>
          )}
        </div>
        <SimpleSelect
          value={sort}
          onValueChange={(value) => onSort(value as DeckShopSort)}
          options={SORT_OPTIONS}
          aria-label="정렬"
          className="h-9 w-32 shrink-0 rounded-full"
        />
      </div>
    </div>
  );
}
