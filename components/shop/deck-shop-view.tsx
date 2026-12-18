"use client";

import { PageBreadcrumb } from "@/components/layout/page-breadcrumb";
import { CircleDollarSign, SearchX, Store } from "lucide-react";
import { TitleBadge } from "@/components/achievements/title-badge";
import { useEffect, useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/page-state";
import { DeckPublishDialog } from "@/components/deck/deck-publish-dialog";
import { DeckDetailDialog } from "@/components/shop/deck-detail-dialog";
import { DeckShopToolbar } from "@/components/shop/deck-shop-toolbar";
import { useLibrary } from "@/contexts/LibraryContext";
import { BREADCRUMB_LABELS, NICKNAME_FALLBACK, type DeckShopSort, type DeckShopTab } from "@/lib/constants";
import { loadShopDecks } from "@/lib/data";
import { deckLanguages, formatNumber } from "@/lib/format";
import type { BuyDeckResult, DeckListing, ShopDeck } from "@/lib/types";
import { t } from "@/lib/i18n";

function ShopDeckCard({ deck, action, onOpen }: { deck: ShopDeck; action: string; onOpen: () => void }) {
  const badge = deck.mine
    ? t("내가 올린 덱")
    : deck.owned_deck_id
      ? t("내 덱에 있음")
      : deck.purchased
        ? t("다시 받기 무료")
        : null;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface p-5 text-left transition-colors hover:border-primary"
    >
      <div className="flex w-full flex-col gap-2">
        <div className="flex min-h-6 items-center justify-between gap-2">
          {badge ? (
            <span className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-bold text-primary">{badge}</span>
          ) : (
            <span />
          )}
          <span className="text-xs font-medium text-ink-subtle">{deckLanguages(deck.lang_front, deck.lang_back)}</span>
        </div>
        <h2 className="mt-1 text-base font-extrabold break-words text-ink">{deck.title}</h2>
        <p className="text-xs text-ink-muted tabular-nums">
          {t("카드 {0}장 ·", { 0: formatNumber(deck.card_count) })}{" "}<TitleBadge titleKey={deck.seller_title} className="mr-1 align-middle" />
          {t("{0} · {1}명이 받았어요", { 0: deck.seller_name || NICKNAME_FALLBACK, 1: formatNumber(deck.sales_count) })}
        </p>
        {deck.mine && (
          <p className="flex items-center gap-1 text-xs font-bold text-ink tabular-nums">
            <CircleDollarSign className="size-3.5 text-coin" aria-hidden />{t("번 코인 {0}", { 0: formatNumber(deck.earned) })}
          </p>
        )}
        {deck.description && <p className="line-clamp-2 text-sm break-words text-ink-muted">{deck.description}</p>}
      </div>
      <div className="flex w-full items-center justify-between gap-2">
        <span className="flex items-center gap-1 text-sm font-extrabold text-ink tabular-nums">
          {deck.price > 0 ? (
            <>
              <CircleDollarSign className="size-4 text-coin" aria-hidden />
              {t("{0}코인", { 0: formatNumber(deck.price) })}
            </>
          ) : (
            t("무료")
          )}
        </span>
        <span className="text-xs font-bold text-primary">{action}</span>
      </div>
    </button>
  );
}

const byLatest = (a: ShopDeck, b: ShopDeck) => Date.parse(b.created_at) - Date.parse(a.created_at);
const COMPARE: Record<DeckShopSort, (a: ShopDeck, b: ShopDeck) => number> = {
  latest: byLatest,
  popular: (a, b) => b.sales_count - a.sales_count || byLatest(a, b),
  price: (a, b) => a.price - b.price || byLatest(a, b),
};

/** 탭 · 검색어(제목 · 설명 · 판매자) · 정렬을 받아 온 목록에 적용 */
function filterDecks(decks: ShopDeck[], tab: DeckShopTab, query: string, sort: DeckShopSort): ShopDeck[] {
  const words = query.trim().toLowerCase();
  return decks
    .filter((deck) => tab === "all" || deck.mine)
    .filter(
      (deck) =>
        !words ||
        [deck.title, deck.description, deck.seller_name || NICKNAME_FALLBACK].some((text) =>
          text.toLowerCase().includes(words),
        ),
    )
    .sort(COMPARE[sort]);
}

/** 판매 정보 다이얼로그 대상: 열 때의 카드 수로 고정 (내린 뒤 닫히는 동안 '카드 부족'이 보이지 않게) */
type PublishTarget = { deckId: string; cardCount: number };

/** 덱 상점: 올라온 덱 목록 · 내가 올린 덱 · 검색 · 정렬 · 눌러서 상세(사기) 또는 판매 정보 */
export function DeckShopView() {
  const { decks: libraryDecks } = useLibrary();
  const [decks, setDecks] = useState<ShopDeck[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [tab, setTab] = useState<DeckShopTab>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<DeckShopSort>("latest");
  // 닫히는 동안에도 내용이 남도록 고른 덱과 열림을 따로 둔다
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [publishTarget, setPublishTarget] = useState<PublishTarget | null>(null);
  const [publishOpen, setPublishOpen] = useState(false);

  useEffect(() => {
    let active = true;
    loadShopDecks().then(
      (rows) => active && setDecks(rows),
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  function handleBought(listingId: string, result: BuyDeckResult) {
    setDecks((current) =>
      current?.map((deck) =>
        deck.id === listingId
          ? {
              ...deck,
              purchased: true,
              owned_deck_id: result.deck_id,
              sales_count: result.redownload ? deck.sales_count : deck.sales_count + 1,
            }
          : deck,
      ) ?? null,
    );
  }

  // 판매 정보를 고쳤으면 가격 · 설명만 바꾸고, 내렸으면 목록에서 뺀다
  function handleListingChanged(deckId: string, listing: DeckListing | null) {
    setDecks(
      (current) =>
        current?.flatMap((deck) => {
          if (deck.deck_id !== deckId) return [deck];
          return listing ? [{ ...deck, price: listing.price, description: listing.description }] : [];
        }) ?? null,
    );
  }

  const selected = decks?.find((deck) => deck.id === selectedId) ?? null;
  const publishDeck = publishTarget ? (libraryDecks.find((deck) => deck.id === publishTarget.deckId) ?? null) : null;
  const publishListing = publishTarget ? (decks?.find((deck) => deck.deck_id === publishTarget.deckId) ?? null) : null;
  const mineCount = decks ? decks.filter((deck) => deck.mine).length : null;

  let body: React.ReactNode;
  if (failed) {
    body = (
      <ErrorState
        onRetry={() => {
          setFailed(false);
          setAttempt((value) => value + 1);
        }}
      />
    );
  } else if (decks === null) {
    body = <LoadingState />;
  } else {
    const shown = filterDecks(decks, tab, query, sort);
    if (shown.length > 0) {
      body = (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((deck) => (
            <ShopDeckCard
              key={deck.id}
              deck={deck}
              action={tab === "mine" ? t("내가 올린 덱 수정 →") : t("자세히 →")}
              onOpen={() => {
                if (tab === "mine") {
                  setPublishTarget({ deckId: deck.deck_id, cardCount: deck.card_count });
                  setPublishOpen(true);
                } else {
                  setSelectedId(deck.id);
                  setOpen(true);
                }
              }}
            />
          ))}
        </div>
      );
    } else if (query.trim()) {
      body = <EmptyState icon={SearchX} title={t("찾는 덱이 없어요")} />;
    } else if (tab === "mine") {
      body = (
        <EmptyState
          icon={Store}
          title={t("아직 올린 덱이 없어요")}
          description={t("내 덱 화면의 덱 메뉴에서 '덱 공유에 올리기'로 올릴 수 있어요.")}
        />
      );
    } else {
      body = (
        <EmptyState
          icon={Store}
          title={t("아직 올라온 덱이 없어요")}
          description={t("내 덱 화면의 덱 메뉴에서 '덱 공유에 올리기'로 첫 덱을 올려 보세요.")}
        />
      );
    }
  }

  return (
    <>
      <PageBreadcrumb items={[{ label: BREADCRUMB_LABELS.deckShare }]} />
      <h1 className="sr-only">{t("덱 공유")}</h1>
      <div className="flex flex-col gap-6">
        <DeckShopToolbar
          tab={tab}
          onTab={setTab}
          mineCount={mineCount}
          query={query}
          onQuery={setQuery}
          sort={sort}
          onSort={setSort}
        />
        {body}
      </div>
      {/* 다시 읽은 목록에 고른 덱이 없으면(판매 중지) 닫는다 */}
      <DeckDetailDialog
        open={open && selected !== null}
        onOpenChange={setOpen}
        deck={selected}
        onBought={handleBought}
        onStale={() => setAttempt((value) => value + 1)}
      />
      <DeckPublishDialog
        open={publishOpen && publishDeck !== null}
        onOpenChange={setPublishOpen}
        deck={publishDeck}
        cardCount={publishTarget?.cardCount ?? 0}
        listing={publishListing}
        onChanged={handleListingChanged}
      />
    </>
  );
}
