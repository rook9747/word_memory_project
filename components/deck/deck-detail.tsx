"use client";

import { PageBreadcrumb } from "@/components/layout/page-breadcrumb";
import { DeckSwitcher } from "@/components/deck/deck-switcher";
import { cn } from "cn";
import {
  AudioLines,
  Bookmark,
  Brain,
  FilePlus2,
  FileQuestion,
  Layers,
  Pencil,
  PenLine,
  Puzzle,
  Repeat2,
  Sparkles,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/page-state";
import { CardList, type CardListHandle } from "@/components/deck/card-list";
import { DeckFormDialog } from "@/components/deck/deck-form-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { useLibrary } from "@/contexts/LibraryContext";
import { useDeckData } from "@/hooks/use-deck-data";
import { BREADCRUMB_LABELS, CARD_STATE_LABELS, CARD_STATES, CHAPTER_LABEL } from "@/lib/constants";
import { deleteDeck, toUserMessage } from "@/lib/data";
import { deckLanguages, formatNumber } from "@/lib/format";
import { isImportableFile, setPendingImport } from "@/lib/import/pending";
import type { CardRow, CardStateRow } from "@/lib/types";
import { listChapters } from "@/lib/write-quiz";
import { t } from "@/lib/i18n";

type ModeTile = {
  key: string;
  label: string;
  description: string;
  icon: LucideIcon;
  tone: string;
  href?: string;
};

function ModePicker({ deckId, disabled }: { deckId: string; disabled: boolean }) {
  const tiles: ModeTile[] = [
    {
      key: "review",
      label: t("FSRS 간격 반복학습"),
      description: t("기억 곡선 맞춤 학습"),
      icon: Brain,
      tone: "bg-primary-soft text-primary",
      href: `/study/review?deck=${deckId}`,
    },
    {
      key: "flashcards",
      label: t("플래시카드"),
      description: t("카드 뒤집기 · 발음"),
      icon: Repeat2,
      tone: "bg-success-soft text-success-ink",
      href: `/study/flashcards?deck=${deckId}`,
    },
    {
      key: "write",
      label: t("쓰기 퀴즈"),
      description: t("뜻 보고 단어 입력"),
      icon: PenLine,
      tone: "bg-coin-soft text-coin-ink",
      href: `/study/write?deck=${deckId}`,
    },
    {
      key: "spell",
      label: t("받아쓰기"),
      description: t("발음 듣고 철자 입력"),
      icon: AudioLines,
      tone: "bg-xp-soft text-xp-ink",
      href: `/study/spell?deck=${deckId}`,
    },
    {
      key: "match",
      label: "Match",
      description: t("단어·뜻 짝맞추기"),
      icon: Puzzle,
      tone: "bg-streak-soft text-streak",
      href: `/study/match?deck=${deckId}`,
    },
    {
      key: "test",
      label: "Test",
      description: t("객관식 4지선다"),
      icon: FileQuestion,
      tone: "bg-error-soft text-error",
      href: `/study/test?deck=${deckId}`,
    },
  ];

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-extrabold text-ink">{t("학습 모드")}</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {tiles.map((tile) => {
          const content = (
            <>
              <span className={cn("flex size-8 items-center justify-center rounded-lg", tile.tone)}>
                <tile.icon className="size-4" aria-hidden />
              </span>
              <span>
                <span className="block text-sm leading-snug font-bold break-keep text-ink group-hover:text-primary">{tile.label}</span>
                <span className="mt-0.5 block text-xs break-keep text-ink-muted">{tile.description}</span>
              </span>
            </>
          );
          const base = "group flex flex-col gap-2 rounded-xl border border-border bg-surface p-3 transition-colors";
          return tile.href && !disabled ? (
            <Link key={tile.key} href={tile.href} className={cn(base, "hover:border-primary")}>
              {content}
            </Link>
          ) : (
            <div key={tile.key} aria-disabled className={cn(base, "opacity-60")}>
              {content}
            </div>
          );
        })}
      </div>
    </section>
  );
}

const MASTERY_TONES: Record<number, string> = {
  [CARD_STATES.New]: "bg-surface-hover",
  [CARD_STATES.Learning]: "bg-xp",
  [CARD_STATES.Review]: "bg-success",
  [CARD_STATES.Relearning]: "bg-streak",
};

/** 숙련도 분포: 카드 상태별 개수 */
function MasteryBar({ cards, states }: { cards: CardRow[]; states: Map<string, CardStateRow> }) {
  const counts = [0, 0, 0, 0];
  for (const card of cards) counts[states.get(card.id)?.state ?? CARD_STATES.New] += 1;
  const total = cards.length;

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5">
      <h2 className="text-sm font-extrabold text-ink">{t("숙련도 분포")}</h2>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface-subtle" aria-hidden>
        {counts.map((count, state) =>
          count > 0 ? (
            <div key={state} className={MASTERY_TONES[state]} style={{ width: `${(count / total) * 100}%` }} />
          ) : null,
        )}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-ink-muted">
        {counts.map((count, state) => (
          <li key={state} className="flex items-center gap-1.5">
            <span className={cn("size-2.5 rounded-full", MASTERY_TONES[state])} aria-hidden />
            {CARD_STATE_LABELS[state]} <strong className="text-ink tabular-nums">{formatNumber(count)}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** 카드가 없는 덱: 파일을 끌어 놓으면 '단어 추가·가져오기' 화면으로 넘겨 바로 읽는다 */
function FileDropEmptyState({ deckId }: { deckId: string }) {
  const router = useRouter();
  const [dragging, setDragging] = useState(false);

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (!file) return;
    if (!isImportableFile(file)) {
      toast.error(t("CSV·엑셀·apkg 파일만 올릴 수 있어요."));
      return;
    }
    setPendingImport(deckId, file);
    router.push(`/decks/${deckId}/edit?tab=file`);
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={handleDrop}
      className={cn(
        "rounded-2xl transition-shadow",
        dragging && "ring-2 ring-primary ring-offset-2 ring-offset-canvas",
      )}
    >
      <EmptyState
        icon={FilePlus2}
        title={t("아직 카드가 없어요")}
        description={t("AI에게 단어 목록을 부탁해 붙여넣는 게 제일 쉬워요. 엑셀·Anki 파일을 올리거나 한 장씩 적어도 돼요.")}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Link href={`/decks/${deckId}/edit?tab=ai`} className={buttonVariants()} data-icon="inline-start">
              <Sparkles />
              {t("AI로 단어 만들기")}
            </Link>
            <Link href={`/decks/${deckId}/edit?tab=file`} className={buttonVariants({ variant: "outline" })}>
              {t("다른 방법으로 넣기")}
            </Link>
          </div>
        }
      />
    </div>
  );
}

export function DeckDetail() {
  const { id } = useParams<{ id: string }>();
  // 헤더 검색에서 단어를 눌러 오면 ?q=단어
  const searchQuery = useSearchParams().get("q");
  const router = useRouter();
  const { reload: reloadLibrary, patchDeck } = useLibrary();
  const { deck, cards, states, setCards, setStates, loading, error, notFound, reload } = useDeckData(id);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const cardListRef = useRef<CardListHandle>(null);


  if (loading) return <LoadingState />;
  if (error) return <ErrorState onRetry={reload} />;
  if (notFound || !deck || !cards) {
    return (
      <EmptyState
        icon={Layers}
        title={t("덱을 찾을 수 없어요")}
        description={t("삭제됐거나 내 덱이 아니에요.")}
        action={
          <Link href="/decks" className={buttonVariants({ variant: "secondary" })}>
            {t("내 덱으로")}
          </Link>
        }
      />
    );
  }

  const chapterCount = listChapters(cards).length;
  // 책갈피 위치: 챕터로 묶인 덱은 챕터, 아니면 몇 번째 카드인지
  const bookmarkIndex = deck.bookmark_card_id ? cards.findIndex((card) => card.id === deck.bookmark_card_id) : -1;
  const bookmarkCard = bookmarkIndex === -1 ? null : cards[bookmarkIndex];

  return (
    <>
      <PageBreadcrumb
        items={[{ label: BREADCRUMB_LABELS.decks, href: "/decks" }, { label: deck.title }]}
        action={<DeckSwitcher currentId={deck.id} />}
      />
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold tracking-tight break-words text-ink">{deck.title}</h1>
            <p className="mt-1 text-sm text-ink-muted">
              {t("{0} · 총 {1}단어", { 0: deckLanguages(deck.lang_front, deck.lang_back), 1: formatNumber(cards.length) })}
              {chapterCount > 0 && t(" · 챕터 {0}개", { 0: formatNumber(chapterCount) })}
            </p>
            {bookmarkCard && (
              <button
                type="button"
                onClick={() => cardListRef.current?.jumpToBookmark()}
                className="mt-1.5 flex items-start gap-1 rounded-sm text-left text-sm font-bold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <Bookmark className="mt-0.5 size-4 shrink-0 fill-primary" aria-hidden />
                <span className="min-w-0 break-words">
                  <span className="sr-only">{t("책갈피로 이동:")}{" "}</span>
                  {t("{0} · {1}까지 봤어요", { 0: bookmarkCard.chapter !== null
                    ? `${CHAPTER_LABEL} ${bookmarkCard.chapter}`
                    : t("{0}번째 카드", { 0: formatNumber(bookmarkIndex + 1) }), 1: bookmarkCard.front })}
                </span>
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/decks/${deck.id}/edit`} className={buttonVariants()} data-icon="inline-start">
              <FilePlus2 />
              {t("단어 추가·가져오기")}
            </Link>
            <Button variant="outline" onClick={() => setEditOpen(true)} data-icon="inline-start">
              <Pencil />{t("덱 정보 수정")}
            </Button>
            <Button variant="ghost" size="icon" onClick={() => setDeleteOpen(true)} aria-label={t("덱 삭제")} className="text-ink-muted">
              <Trash2 />
            </Button>
          </div>
        </div>
      </div>

      <ModePicker deckId={deck.id} disabled={cards.length === 0} />

      {cards.length === 0 ? (
        <FileDropEmptyState deckId={deck.id} />
      ) : (
        <>
          <MasteryBar cards={cards} states={states} />
          <section className="flex flex-col gap-3">
            {/* 같은 덱에서 다른 단어로 들어오면 검색창을 새 단어로 다시 연다 */}
            <CardList
              key={searchQuery ?? ""}
              ref={cardListRef}
              deckId={deck.id}
              cards={cards}
              states={states}
              bookmarkCardId={deck.bookmark_card_id}
              initialQuery={searchQuery}
              onCardsChange={setCards}
              onStatesChange={setStates}
              onBookmarkChange={(cardId) => patchDeck(deck.id, { bookmark_card_id: cardId })}
            />
          </section>
        </>
      )}

      <DeckFormDialog open={editOpen} onOpenChange={setEditOpen} deck={deck} onSaved={() => void reload()} />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t("덱을 삭제할까요?")}
        description={t("'{0}'의 카드와 학습 일정이 모두 지워지고 되돌릴 수 없어요. 복습 기록 수치(스트릭 등)는 남아요.", { 0: deck.title })}
        onConfirm={async () => {
          try {
            await deleteDeck(deck.id);
            await reloadLibrary();
            toast.success(t("덱을 삭제했어요."));
            router.push("/decks");
          } catch (err) {
            toast.error(toUserMessage(err, t("덱을 삭제하지 못했어요.")));
            throw err;
          }
        }}
      />
    </>
  );
}
