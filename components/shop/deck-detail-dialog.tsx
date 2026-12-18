"use client";

import { CircleDollarSign, Download, LoaderCircle } from "lucide-react";
import { TitleBadge } from "@/components/achievements/title-badge";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { useLibrary } from "@/contexts/LibraryContext";
import {
  DECK_LISTING_MAX_CARDS,
  DECK_LISTING_MIN_CARDS,
  DECK_PREVIEW_CARDS,
  NICKNAME_FALLBACK,
} from "@/lib/constants";
import { buyDeck, isStaleShopError, loadDeckPreview, toUserMessage } from "@/lib/data";
import { deckLanguages, formatNumber } from "@/lib/format";
import type { BuyDeckResult, DeckPreviewCard, ShopDeck } from "@/lib/types";
import { t } from "@/lib/i18n";

/** 앞쪽 카드 미리 보기: 다이얼로그를 열 때마다 새로 불러온다 */
function Preview({ listingId }: { listingId: string }) {
  const [cards, setCards] = useState<DeckPreviewCard[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    loadDeckPreview(listingId).then(
      (rows) => active && setCards(rows),
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
  }, [listingId, attempt]);

  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-xs font-bold text-ink-muted">{t("앞 {0}장 미리 보기", { 0: DECK_PREVIEW_CARDS })}</h3>
      {failed ? (
        <p className="flex items-center gap-2 text-xs text-destructive">
          {t("미리 보기를 불러오지 못했어요.")}
          <button
            type="button"
            className="font-bold text-primary hover:underline"
            onClick={() => {
              setFailed(false);
              setAttempt((value) => value + 1);
            }}
          >
            {t("다시 시도")}
          </button>
        </p>
      ) : cards === null ? (
        <p className="flex items-center gap-2 py-6 text-xs text-ink-muted" role="status">
          <LoaderCircle className="size-4 animate-spin text-primary" aria-hidden />
          {t("불러오는 중…")}
        </p>
      ) : (
        <ul className="max-h-64 divide-y divide-border overflow-y-auto rounded-xl border border-border">
          {cards.map((card, index) => (
            <li key={index} className="grid grid-cols-2 gap-3 px-3 py-2">
              <span className="font-semibold break-words text-ink">{card.front}</span>
              <span className="break-words text-ink-muted">{card.back}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** 아래 버튼: 내 덱 · 가진 덱이면 열기, 아니면 사기 (buy_deck과 같은 조건) */
function BuyAction({
  deck,
  coins,
  busy,
  onBuy,
}: {
  deck: ShopDeck;
  coins: number;
  busy: boolean;
  onBuy: () => void;
}) {
  if (deck.mine || deck.owned_deck_id) {
    return (
      <div className="flex w-full flex-col-reverse items-center gap-2 sm:flex-row sm:justify-end">
        <span className="text-xs font-semibold text-ink-muted">
          {deck.mine ? t("내가 올린 덱이에요.") : t("이미 내 덱에 있어요.")}
        </span>
        <Link href={`/decks/${deck.mine ? deck.deck_id : deck.owned_deck_id}`} className={buttonVariants()}>
          {t("내 덱에서 열기")}
        </Link>
      </div>
    );
  }
  if (deck.card_count < DECK_LISTING_MIN_CARDS || deck.card_count > DECK_LISTING_MAX_CARDS) {
    return <Button disabled>{t("지금은 받을 수 없는 덱이에요")}</Button>;
  }

  const price = deck.purchased ? 0 : deck.price;
  const shortage = price - coins;
  const label = busy
    ? price > 0
      ? t("사는 중…")
      : t("받는 중…")
    : deck.purchased
      ? t("다시 받기 (무료)")
      : price === 0
        ? t("무료로 받기")
        : t("{0}코인으로 사기", { 0: formatNumber(price) });
  const Icon = busy ? LoaderCircle : price > 0 ? CircleDollarSign : Download;

  return (
    <div className="flex w-full flex-col-reverse items-center gap-2 sm:flex-row sm:justify-end">
      {shortage > 0 && (
        <span className="text-xs font-semibold text-ink-muted tabular-nums">{t("{0}코인 더 필요해요", { 0: formatNumber(shortage) })}</span>
      )}
      <Button className="w-full sm:w-auto" disabled={busy || shortage > 0} onClick={onBuy}>
        <Icon data-icon="inline-start" className={busy ? "animate-spin" : price > 0 ? "text-coin" : undefined} aria-hidden />
        <span className="tabular-nums">{label}</span>
      </Button>
    </div>
  );
}

/** 덱 상점 상세: 설명 · 미리 보기 · 사기 */
export function DeckDetailDialog({
  open,
  onOpenChange,
  deck,
  onBought,
  onStale,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deck: ShopDeck | null;
  /** 사거나 다시 받은 뒤 목록 고치기 */
  onBought: (listingId: string, result: BuyDeckResult) => void;
  /** 목록이 늦은 상태라 실패했을 때 목록 다시 읽기 */
  onStale: () => void;
}) {
  const { profile, refreshProfile } = useAuth();
  const { reload: reloadLibrary } = useLibrary();
  const [busy, setBusy] = useState(false);

  async function handleBuy() {
    if (!deck || busy) return;
    setBusy(true);
    try {
      const result = await buyDeck(deck.id);
      onBought(deck.id, result);
      toast.success(result.price > 0 ? t("덱을 샀어요. 내 덱에서 볼 수 있어요.") : t("덱을 받았어요. 내 덱에서 볼 수 있어요."));
      void refreshProfile();
      void reloadLibrary();
    } catch (error) {
      toast.error(toUserMessage(error, t("덱을 받지 못했어요.")));
      if (isStaleShopError(error)) onStale();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        {deck && (
          <>
            <DialogHeader>
              <DialogTitle className="pr-6 break-words">{deck.title}</DialogTitle>
              <DialogDescription>
                {t("{0} · 카드 {1}장 ·", { 0: deckLanguages(deck.lang_front, deck.lang_back), 1: formatNumber(deck.card_count) })}
                <TitleBadge titleKey={deck.seller_title} className="mr-1 align-middle" />
                {t("{0} · {1}명이 받았어요", { 0: deck.seller_name || NICKNAME_FALLBACK, 1: formatNumber(deck.sales_count) })}
              </DialogDescription>
            </DialogHeader>
            {deck.description && (
              <p className="text-sm break-words whitespace-pre-line text-ink">{deck.description}</p>
            )}
            <Preview key={deck.id} listingId={deck.id} />
            {!deck.mine && !deck.owned_deck_id && (
              <p className="text-xs text-ink-muted">{t("받으면 내 덱에 복사본이 생겨요.")}</p>
            )}
            <DialogFooter>
              <BuyAction deck={deck} coins={profile?.coins ?? 0} busy={busy} onBuy={() => void handleBuy()} />
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
