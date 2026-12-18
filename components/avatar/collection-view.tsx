"use client";

import { PageBreadcrumb } from "@/components/layout/page-breadcrumb";
import { cn } from "cn";
import { PackageOpen } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useId, useState, type ReactNode } from "react";
import { CollectionDialog } from "@/components/avatar/collection-dialog";
import { CollectionGrid } from "@/components/avatar/collection-grid";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/page-state";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/contexts/AuthContext";
import { useAvatarCatalog } from "@/hooks/use-avatar-catalog";
import { compareItems, itemsOfSlot, parseAvatarConfig } from "@/lib/avatar";
import { BREADCRUMB_LABELS, COLLECTION_PAGE_SIZE, ITEM_SLOT_LABELS, ITEM_SLOTS, type ItemSlot } from "@/lib/constants";
import { formatNumber } from "@/lib/format";
import type { Item } from "@/lib/types";
import { t } from "@/lib/i18n";

/** 도감을 연 곳: 브레드크럼의 앞 단계 */
const PARENT = {
  shop: { href: "/shop", label: BREADCRUMB_LABELS.shop },
  me: { href: "/me", label: BREADCRUMB_LABELS.me },
} as const;

const NO_OWNED: Record<ItemSlot, string> = {
  character: t("아직 가진 캐릭터가 없어요"),
  background: t("아직 가진 배경이 없어요"),
  dance: t("아직 가진 춤이 없어요"),
};

/**
 * 도감 (상점 '도감' 알약 → /shop/collection, 옷장 '전체 도감 보기' → /me/collection, 옷장 배경 탭에서는 ?tab=background).
 * 위 알약 탭으로 캐릭터 · 배경 · 춤을 바꾸고, 칸을 누르면 창으로 크게 본다(아직 없는 것도). '가진 것만 보기'로 모은 것만 거른다
 */
export function CollectionView({ from }: { from: keyof typeof PARENT }) {
  const { profile } = useAuth();
  const { catalog, loading, error, reload } = useAvatarCatalog();
  const id = useId();
  // 보는 분류는 주소(?tab=)에서: 옷장 배경 탭에서 열면 배경부터, 화면이 보존된 채 다시 열려도 링크가 고른 탭을 따른다
  const tab = useSearchParams().get("tab");
  const slot = ITEM_SLOTS.find((key) => key === tab) ?? "character";
  const [ownedOnly, setOwnedOnly] = useState(false);
  // 쪽 번호는 어느 분류의 쪽인지와 함께 들어 분류가 바뀌면 1쪽부터
  const [paging, setPaging] = useState({ slot, page: 1 });
  const [dialogOpen, setDialogOpen] = useState(false);
  // 창이 닫히는 동안에도 내용이 남도록 마지막으로 누른 칸은 지우지 않는다
  const [picked, setPicked] = useState<Item | null>(null);
  if (!profile) return null;

  const page = paging.slot === slot ? paging.page : 1;
  const setPage = (next: number) => setPaging({ slot, page: next });
  const changeSlot = (key: ItemSlot) => {
    setPaging({ slot: key, page: 1 });
    // 화면 이동 없이 주소만 바꾼다(Next 라우터가 useSearchParams에 반영)
    window.history.replaceState(null, "", key === "character" ? window.location.pathname : `?tab=${key}`);
  };

  // 분류마다 전체 칸(등급 순)과 가진 칸: 제목 · 탭 글자에도 모은 수를 쓴다
  const collect = (key: ItemSlot) => {
    const all = catalog ? itemsOfSlot(catalog.items, key).sort(compareItems) : [];
    return { all, owned: all.filter((item) => catalog?.owned.has(item.id)) };
  };
  const current = parseAvatarConfig(profile.avatar_config)[slot];
  const shownList = collect(slot);
  const items = ownedOnly ? shownList.owned : shownList.all;

  let content: ReactNode;
  if (loading) content = <LoadingState />;
  else if (error || !catalog) content = <ErrorState onRetry={() => void reload()} />;
  else if (ownedOnly && items.length === 0) content = <EmptyState icon={PackageOpen} title={NO_OWNED[slot]} />;
  else
    content = (
      <section className="rounded-2xl border border-border bg-surface p-5">
        <CollectionGrid
          items={items}
          owned={catalog.owned}
          selected={current}
          page={page}
          onPageChange={setPage}
          onPick={(item) => {
            setPicked(item);
            setDialogOpen(true);
          }}
        />
      </section>
    );

  return (
    <>
      <div className="flex flex-col gap-4">
        <PageBreadcrumb items={[PARENT[from], { label: BREADCRUMB_LABELS.collection }]} />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            {/* 다른 분류 제목도 안 보이게 겹쳐 두어 제목 칸이 가장 긴 제목 너비가 된다: 탭을 바꿔도 옆 탭 줄이 움직이지 않게 */}
            <h1 className="grid text-2xl font-extrabold tracking-tight text-ink">
              {ITEM_SLOTS.map((key) => {
                const list = collect(key);
                return (
                  <span key={key} className={cn("col-start-1 row-start-1", key !== slot && "invisible")}>
                    {t("{0} 도감", { 0: ITEM_SLOT_LABELS[key] })}
                    {catalog && (
                      <span className="text-primary tabular-nums">
                        {" "}
                        {formatNumber(list.owned.length)} / {formatNumber(list.all.length)}
                      </span>
                    )}
                  </span>
                );
              })}
            </h1>
            <div
              role="tablist"
              aria-label={t("도감 분류")}
              className="flex w-fit items-center rounded-full border border-border bg-surface p-1"
            >
              {ITEM_SLOTS.map((key) => {
                const list = collect(key);
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    id={`${id}-tab-${key}`}
                    aria-selected={slot === key}
                    aria-controls={`${id}-panel`}
                    onClick={() => changeSlot(key)}
                    className={cn(
                      // 고른 탭도 글자 굵기는 같게: 굵기가 바뀌면 알약 너비가 달라져 옆 탭이 움직인다
                      "rounded-full px-4 py-1.5 text-xs font-bold tabular-nums transition-colors",
                      slot === key ? "bg-primary text-on-primary" : "text-ink-muted hover:text-ink",
                    )}
                  >
                    {ITEM_SLOT_LABELS[key]}
                    {catalog && ` (${formatNumber(list.owned.length)}/${formatNumber(list.all.length)})`}
                  </button>
                );
              })}
            </div>
          </div>
          {catalog && (
            <div className="flex items-center gap-2.5 rounded-full border border-border bg-surface px-3.5 py-2">
              <Switch
                id={`${id}-owned`}
                checked={ownedOnly}
                onCheckedChange={(checked) => {
                  setOwnedOnly(checked);
                  setPage(1);
                }}
              />
              <Label htmlFor={`${id}-owned`} className="text-xs font-bold text-ink-muted">
                {t("가진 것만 보기")}
              </Label>
            </div>
          )}
        </div>
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${slot}`}>
        {content}
      </div>
      {picked && catalog && (
        <CollectionDialog
          item={picked}
          owned={catalog.owned.has(picked.id)}
          items={items}
          onNavigate={(item) => {
            setPicked(item);
            // 창을 닫으면 목록도 그 칸이 있는 쪽을 보여 준다
            setPage(Math.floor(items.findIndex((other) => other.id === item.id) / COLLECTION_PAGE_SIZE) + 1);
          }}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
        />
      )}
    </>
  );
}
