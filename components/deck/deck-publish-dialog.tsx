"use client";

import { cn } from "cn";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  DECK_DESCRIPTION_MAX,
  DECK_LISTING_MAX_CARDS,
  DECK_LISTING_MIN_CARDS,
  DECK_PRICE_MAX,
  DECK_SELLER_SHARE_PERCENT,
} from "@/lib/constants";
import { publishDeck, toUserMessage, unpublishDeck } from "@/lib/data";
import { formatNumber } from "@/lib/format";
import type { Deck, DeckListing } from "@/lib/types";
import { t } from "@/lib/i18n";

type Busy = "save" | "remove" | null;

/** 이미 올린 덱의 판매 정보 중 다이얼로그가 쓰는 칸 (내 덱 화면 · 덱 상점 공통) */
type ListingFields = Pick<DeckListing, "price" | "description">;

/** 가격 입력 → 0~DECK_PRICE_MAX 정수 (아니면 null) */
function parsePrice(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;
  const price = Number(value);
  return price <= DECK_PRICE_MAX ? price : null;
}

/** 상점에 올릴 수 없는 이유 (publish_deck 함수와 같은 조건, 올릴 수 있으면 null) */
function blockedReason(deck: Deck, cardCount: number): string | null {
  if (deck.source === "clone") return t("다른 사람에게서 받은 덱은 덱 공유에 올릴 수 없어요.");
  const now = t("지금 {0}장", { 0: formatNumber(cardCount) });
  if (cardCount < DECK_LISTING_MIN_CARDS) return t("카드가 {0}장 이상이어야 올릴 수 있어요. ({1})", { 0: DECK_LISTING_MIN_CARDS, 1: now });
  if (cardCount > DECK_LISTING_MAX_CARDS) {
    return t("카드가 {0}장 이하여야 올릴 수 있어요. ({1})", { 0: formatNumber(DECK_LISTING_MAX_CARDS), 1: now });
  }
  return null;
}

/** 입력 칸: 다이얼로그를 열 때마다 새로 그려져 판매 정보(없으면 무료 · 빈 설명)로 시작한다 */
function PublishForm({
  deck,
  cardCount,
  listing,
  busy,
  setBusy,
  onChanged,
  onClose,
}: {
  deck: Deck;
  cardCount: number;
  listing: ListingFields | null;
  busy: Busy;
  setBusy: (busy: Busy) => void;
  onChanged: (deckId: string, listing: DeckListing | null) => void;
  onClose: () => void;
}) {
  const [price, setPrice] = useState(String(listing?.price ?? 0));
  const [description, setDescription] = useState(listing?.description ?? "");
  // 연 순간의 상태로 고정: 저장 · 내리기 뒤 닫히는 동안 제목 · 버튼이 바뀌어 보이지 않게
  const [editing] = useState(listing !== null);

  const parsedPrice = parsePrice(price);
  const blocked = blockedReason(deck, cardCount);
  const priceHint =
    parsedPrice === null
      ? t("0~{0} 사이 숫자를 넣어 주세요.", { 0: DECK_PRICE_MAX })
      : parsedPrice === 0
        ? t("0이면 무료로 받아 갈 수 있어요.")
        : t("팔릴 때마다 {0}코인을 받아요. (가격의 {1}%)", { 0: formatNumber(Math.floor((parsedPrice * DECK_SELLER_SHARE_PERCENT) / 100)), 1: DECK_SELLER_SHARE_PERCENT });

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (parsedPrice === null || blocked || busy) return;
    setBusy("save");
    try {
      const saved = await publishDeck(deck.id, parsedPrice, description);
      onChanged(deck.id, saved);
      toast.success(editing ? t("올린 덱 정보를 저장했어요.") : t("덱 공유에 올렸어요."));
      onClose();
    } catch (error) {
      toast.error(toUserMessage(error, editing ? t("올린 덱 정보를 저장하지 못했어요.") : t("덱 공유에 올리지 못했어요.")));
    } finally {
      setBusy(null);
    }
  }

  async function handleRemove() {
    if (busy) return;
    setBusy("remove");
    try {
      await unpublishDeck(deck.id);
      onChanged(deck.id, null);
      toast.success(t("덱 공유에서 내렸어요."));
      onClose();
    } catch (error) {
      toast.error(toUserMessage(error, t("덱 공유에서 내리지 못했어요.")));
    } finally {
      setBusy(null);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{editing ? t("내가 올린 덱 수정") : t("덱 공유에 올리기")}</DialogTitle>
        <DialogDescription>
          {editing
            ? t("'{0}' 덱을 덱 공유에 올려 두었어요.", { 0: deck.title })
            : t("'{0}' 덱을 덱 공유에 올려요. 받은 사람의 내 덱에 복사본이 생겨요.", { 0: deck.title })}
        </DialogDescription>
      </DialogHeader>
      {blocked && <p className="text-sm font-semibold text-destructive">{blocked}</p>}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="listing-price">{t("가격 (코인)")}</Label>
        <Input
          id="listing-price"
          inputMode="numeric"
          autoComplete="off"
          maxLength={3}
          value={price}
          aria-invalid={parsedPrice === null || undefined}
          onChange={(event) => setPrice(event.target.value.replace(/\D/g, "").slice(0, 3))}
          className="h-10 w-28 rounded-xl"
        />
        <p className={cn("text-xs", parsedPrice === null ? "text-destructive" : "text-ink-muted")}>{priceHint}</p>
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="listing-description">{t("설명 (선택)")}</Label>
          <span className="text-xs text-ink-subtle tabular-nums">
            {description.length} / {DECK_DESCRIPTION_MAX}
          </span>
        </div>
        <Textarea
          id="listing-description"
          value={description}
          maxLength={DECK_DESCRIPTION_MAX}
          rows={3}
          onChange={(event) => setDescription(event.target.value)}
          placeholder={t("예: 토익 빈출 단어 600개, 예문 포함")}
          className="rounded-xl"
        />
      </div>
      <DialogFooter>
        {editing && (
          <Button type="button" variant="destructive" onClick={() => void handleRemove()} disabled={busy !== null}>
            {busy === "remove" ? t("내리는 중…") : t("덱 공유에서 내리기")}
          </Button>
        )}
        <Button type="submit" disabled={busy !== null || parsedPrice === null || blocked !== null}>
          {busy === "save" ? (editing ? t("저장 중…") : t("올리는 중…")) : editing ? t("저장") : t("올리기")}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** 덱 상점에 올리기 · 올린 덱의 가격과 설명 고치기 · 내리기 */
export function DeckPublishDialog({
  open,
  onOpenChange,
  deck,
  cardCount,
  listing,
  onChanged,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deck: Deck | null;
  cardCount: number;
  /** 이미 올린 덱이면 그 판매 정보 */
  listing: ListingFields | null;
  /** 올리거나 고친 판매 정보 (내렸으면 null) */
  onChanged: (deckId: string, listing: DeckListing | null) => void;
}) {
  const [busy, setBusy] = useState<Busy>(null);

  return (
    <Dialog open={open} onOpenChange={(next) => busy === null && onOpenChange(next)}>
      <DialogContent>
        {deck && (
          <PublishForm
            key={deck.id}
            deck={deck}
            cardCount={cardCount}
            listing={listing}
            busy={busy}
            setBusy={setBusy}
            onChanged={onChanged}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
