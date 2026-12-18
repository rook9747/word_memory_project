"use client";

import { cn } from "cn";
import { Bookmark, Pencil, Search, Star, Trash2, X } from "lucide-react";
import { useImperativeHandle, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { ExamplePreview } from "@/components/common/examples";
import { Pager } from "@/components/common/pager";
import { SimpleSelect } from "@/components/common/simple-select";
import { CardEditDialog } from "@/components/deck/card-edit-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CARD_PAGE_SIZE, CHAPTER_LABEL } from "@/lib/constants";
import { deleteCard, setDeckBookmark, toggleStar, toUserMessage } from "@/lib/data";
import { formatNumber } from "@/lib/format";
import { withStarred } from "@/lib/fsrs";
import type { CardRow, CardStateRow } from "@/lib/types";
import { t } from "@/lib/i18n";

type ChapterGroup = { chapter: number | null; cards: CardRow[] };

/** 챕터별 묶음(번호 순, 챕터 없는 카드는 맨 뒤). 챕터가 하나도 없으면 null */
function groupByChapter(cards: CardRow[]): ChapterGroup[] | null {
  if (!cards.some((card) => card.chapter !== null)) return null;
  const byChapter = new Map<number | null, CardRow[]>();
  for (const card of cards) {
    const list = byChapter.get(card.chapter);
    if (list) list.push(card);
    else byChapter.set(card.chapter, [card]);
  }
  return [...byChapter.entries()]
    .sort(([a], [b]) => (a ?? Number.MAX_SAFE_INTEGER) - (b ?? Number.MAX_SAFE_INTEGER))
    .map(([chapter, list]) => ({ chapter, cards: list }));
}

const rowId = (cardId: string) => `card-row-${cardId}`;

/** 밖(덱 상단 책갈피 문구)에서 책갈피 카드로 이동할 때 쓴다 */
export type CardListHandle = { jumpToBookmark: () => void };

/** 카드 목록: 제목 줄 검색, 별표·책갈피·수정·삭제, 50장씩 페이지 (챕터로 묶인 덱은 챕터별) */
export function CardList({
  ref,
  deckId,
  cards,
  states,
  bookmarkCardId,
  initialQuery,
  onCardsChange,
  onStatesChange,
  onBookmarkChange,
}: {
  ref?: React.Ref<CardListHandle>;
  deckId: string;
  cards: CardRow[];
  states: Map<string, CardStateRow>;
  /** 여기까지 봤다고 표시한 카드 */
  bookmarkCardId: string | null;
  /** 검색창을 이 글자로 채워 연다 (헤더 검색에서 단어를 눌러 들어온 경우) */
  initialQuery?: string | null;
  onCardsChange: (cards: CardRow[]) => void;
  onStatesChange: (states: Map<string, CardStateRow>) => void;
  onBookmarkChange: (cardId: string | null) => void;
}) {
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<CardRow | null>(null);
  const [deleting, setDeleting] = useState<CardRow | null>(null);
  const [starBusy, setStarBusy] = useState<string | null>(null);
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  const [searchOpen, setSearchOpen] = useState(Boolean(initialQuery));
  const [query, setQuery] = useState(initialQuery ?? "");
  // 검색 결과는 따로 넘겨서, 검색을 닫으면 보던 페이지 · 챕터로 돌아간다
  const [searchPage, setSearchPage] = useState(1);
  const searchButtonRef = useRef<HTMLButtonElement>(null);

  // 검색어가 있으면 챕터와 상관없이 덱 전체에서 앞면 · 뒷면에 글자가 든 카드만
  const needle = query.trim().toLowerCase();
  const matches = useMemo(
    () =>
      needle
        ? cards.filter((card) => card.front.toLowerCase().includes(needle) || card.back.toLowerCase().includes(needle))
        : null,
    [cards, needle],
  );

  // 챕터로 묶인 덱은 한 페이지 = 한 챕터
  const groups = useMemo(() => groupByChapter(cards), [cards]);
  const pageCount = matches
    ? Math.max(1, Math.ceil(matches.length / CARD_PAGE_SIZE))
    : groups
      ? groups.length
      : Math.max(1, Math.ceil(cards.length / CARD_PAGE_SIZE));
  const currentPage = Math.min(matches ? searchPage : page, pageCount);
  const visible = matches
    ? matches.slice((currentPage - 1) * CARD_PAGE_SIZE, currentPage * CARD_PAGE_SIZE)
    : groups
      ? groups[currentPage - 1].cards
      : cards.slice((currentPage - 1) * CARD_PAGE_SIZE, currentPage * CARD_PAGE_SIZE);

  // 책갈피 카드가 있는 페이지 (지워진 카드면 null)
  const bookmarkPage = useMemo(() => {
    if (!bookmarkCardId) return null;
    if (groups) {
      const index = groups.findIndex((group) => group.cards.some((card) => card.id === bookmarkCardId));
      return index === -1 ? null : index + 1;
    }
    const index = cards.findIndex((card) => card.id === bookmarkCardId);
    return index === -1 ? null : Math.floor(index / CARD_PAGE_SIZE) + 1;
  }, [bookmarkCardId, cards, groups]);

  function jumpToBookmark() {
    if (bookmarkPage === null || !bookmarkCardId) return;
    // 검색 중이면 닫고 전체 목록에서 찾는다
    flushSync(() => {
      setSearchOpen(false);
      setQuery("");
      setPage(bookmarkPage);
    });
    const row = document.getElementById(rowId(bookmarkCardId));
    row?.scrollIntoView({ block: "center" });
    row?.focus({ preventScroll: true });
  }

  useImperativeHandle(ref, () => ({ jumpToBookmark }));

  /** 검색을 닫으면 원래 목록으로 돌아가고 포커스는 검색 버튼으로 */
  function closeSearch() {
    flushSync(() => {
      setSearchOpen(false);
      setQuery("");
    });
    searchButtonRef.current?.focus();
  }

  /** 다른 카드를 누르면 책갈피를 옮기고, 책갈피 카드를 다시 누르면 뺀다 */
  async function handleBookmark(card: CardRow) {
    const next = card.id === bookmarkCardId ? null : card.id;
    setBookmarkBusy(true);
    try {
      await setDeckBookmark(deckId, next);
      onBookmarkChange(next);
      toast.success(next ? t("'{0}'까지 봤다고 표시했어요.", { 0: card.front }) : t("책갈피를 뺐어요."));
    } catch (error) {
      toast.error(toUserMessage(error, t("책갈피를 저장하지 못했어요.")));
    } finally {
      setBookmarkBusy(false);
    }
  }

  async function handleStar(card: CardRow) {
    setStarBusy(card.id);
    try {
      const starred = await toggleStar(card.id);
      onStatesChange(withStarred(states, card.id, starred));
    } catch (error) {
      toast.error(toUserMessage(error, t("별표를 바꾸지 못했어요.")));
    } finally {
      setStarBusy(null);
    }
  }

  return (
    <>
      <div className="flex min-h-9 items-center justify-between gap-3">
        <h2 className="shrink-0 text-lg font-extrabold text-ink">
          {matches ? t("검색 결과 {0}장", { 0: formatNumber(matches.length) }) : t("카드 {0}장", { 0: formatNumber(cards.length) })}
        </h2>
        {searchOpen ? (
          <div className="relative w-full max-w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-subtle"
              aria-hidden
            />
            <Input
              type="text"
              autoFocus
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setSearchPage(1);
              }}
              onKeyDown={(event) => {
                // 한글 조합 중 Esc는 조합을 끝내는 데 쓰인다
                if (event.key === "Escape" && !event.nativeEvent.isComposing) closeSearch();
              }}
              placeholder={t("단어 · 뜻 검색")}
              aria-label={t("이 덱에서 단어 · 뜻 검색")}
              className="h-9 rounded-full px-9"
            />
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={closeSearch}
              aria-label={t("검색 닫기")}
              className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-full text-ink-muted"
            >
              <X />
            </Button>
          </div>
        ) : (
          <Button
            ref={searchButtonRef}
            variant="ghost"
            size="icon-sm"
            onClick={() => setSearchOpen(true)}
            aria-label={t("이 덱에서 카드 검색")}
            className="text-ink-muted"
          >
            <Search />
          </Button>
        )}
      </div>
      {!matches && (groups || bookmarkPage !== null) && (
        <div className="flex flex-wrap items-center gap-2">
          {groups && (
            <SimpleSelect
              id="card-list-chapter"
              aria-label={t("챕터 고르기")}
              value={String(currentPage)}
              onValueChange={(value) => setPage(Number(value))}
              options={groups.map((group, index) => ({
                value: String(index + 1),
                label: t("{0} · {1}장", { 0: group.chapter === null ? t("챕터 없음") : `${CHAPTER_LABEL} ${group.chapter}`, 1: formatNumber(group.cards.length) }),
              }))}
              className="w-full sm:w-64"
            />
          )}
          {bookmarkPage !== null && (
            <Button variant="outline" onClick={jumpToBookmark} data-icon="inline-start">
              <Bookmark />
              {t("책갈피로 이동")}
            </Button>
          )}
        </div>
      )}
      {visible.length === 0 && (
        <p className="rounded-2xl border border-border bg-surface px-4 py-10 text-center text-sm text-ink-muted">
          {t("맞는 카드가 없어요")}
        </p>
      )}
      <ul
        className={cn(
          "divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface",
          visible.length === 0 && "hidden",
        )}
      >
        {visible.map((card) => {
          const starred = states.get(card.id)?.starred ?? false;
          const bookmarked = card.id === bookmarkCardId;
          return (
            <li
              key={card.id}
              id={rowId(card.id)}
              tabIndex={bookmarked ? -1 : undefined}
              className={cn(
                "flex items-start gap-2 px-3 py-3 outline-none sm:gap-3 sm:px-4",
                bookmarked && "bg-primary-soft",
              )}
            >
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => handleStar(card)}
                disabled={starBusy === card.id}
                aria-label={starred ? t("별표 해제") : t("별표")}
                aria-pressed={starred}
                className={cn(starred ? "text-coin" : "text-ink-subtle")}
              >
                <Star className={cn(starred && "fill-coin")} />
              </Button>
              <div className="grid min-w-0 flex-1 gap-1 pt-1 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-4">
                <div className="min-w-0">
                  <p className="font-bold break-words text-ink">{card.front}</p>
                  {bookmarked && <p className="mt-0.5 text-xs font-bold text-primary">{t("여기까지 봤어요")}</p>}
                </div>
                <div className="min-w-0">
                  <p className="text-sm break-words whitespace-pre-line text-ink">{card.back}</p>
                  <ExamplePreview example={card.example} />
                  {card.note && <p className="mt-0.5 text-xs break-words text-ink-subtle">{t("메모: {0}", { 0: card.note })}</p>}
                </div>
              </div>
              <div className="flex shrink-0 items-center">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => handleBookmark(card)}
                  disabled={bookmarkBusy}
                  aria-label={bookmarked ? t("{0} 책갈피 빼기", { 0: card.front }) : t("{0}에 책갈피", { 0: card.front })}
                  aria-pressed={bookmarked}
                  className={cn(bookmarked ? "text-primary" : "text-ink-muted")}
                >
                  <Bookmark className={cn(bookmarked && "fill-primary")} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setEditing(card)}
                  aria-label={t("{0} 수정", { 0: card.front })}
                  className="text-ink-muted"
                >
                  <Pencil />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setDeleting(card)}
                  aria-label={t("{0} 삭제", { 0: card.front })}
                  className="text-ink-muted"
                >
                  <Trash2 />
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      <Pager page={currentPage} pageCount={pageCount} onPageChange={matches ? setSearchPage : setPage} />

      <CardEditDialog
        card={editing}
        onOpenChange={(open) => !open && setEditing(null)}
        onSaved={(saved) => onCardsChange(cards.map((card) => (card.id === saved.id ? saved : card)))}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={t("카드를 삭제할까요?")}
        description={t("'{0}' 카드와 학습 일정이 지워지고 되돌릴 수 없어요.", { 0: deleting?.front ?? "" })}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await deleteCard(deleting.id);
            onCardsChange(cards.filter((card) => card.id !== deleting.id));
            // DB가 책갈피를 비우므로 화면도 맞춘다
            if (deleting.id === bookmarkCardId) onBookmarkChange(null);
            toast.success(t("카드를 삭제했어요."));
          } catch (error) {
            toast.error(toUserMessage(error, t("카드를 삭제하지 못했어요.")));
            throw error;
          }
        }}
      />
    </>
  );
}
