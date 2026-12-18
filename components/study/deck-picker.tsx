"use client";

import { cn } from "cn";
import { ChevronRight, Layers } from "lucide-react";
import Link from "next/link";
import { ErrorState, LoadingState } from "@/components/common/page-state";
import { StudyMessage, StudyTopBar } from "@/components/study/study-chrome";
import { buttonVariants } from "@/components/ui/button";
import { useLibrary } from "@/contexts/LibraryContext";
import { useStudyOverview } from "@/hooks/use-study-overview";
import { MATCH_MIN_PAIRS, REVIEW_ALL_DECKS, STUDY_MODE_LABELS, TEST_CHOICES } from "@/lib/constants";
import { deckLanguages, formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";

/** 덱 고르기 화면을 먼저 보여 주는 학습 모드 */
export type DeckPickerMode = "review" | "flashcards" | "match" | "test";

type Badge = { text: string; className: string };

type PickerOption = {
  key: string;
  href: string;
  title: string;
  subtitle: string;
  badge: Badge | null;
  /** 고를 수 없음 (오늘 학습할 카드나 카드가 없음) */
  disabled: boolean;
  icon?: boolean;
};

const NO_CARDS: Badge = { text: t("카드 없음"), className: "bg-surface-subtle text-ink-muted" };
/** 시작에 필요한 카드 수: Match는 짝 2쌍, Test는 보기 4개를 만들 수 있어야 한다 */
const MIN_CARDS: Record<Exclude<DeckPickerMode, "review">, number> = {
  flashcards: 1,
  match: MATCH_MIN_PAIRS,
  test: TEST_CHOICES,
};

/** 간격 반복학습: 오늘 학습할 카드 수 */
function reviewBadge(cardCount: number, waiting: number): Badge {
  if (cardCount === 0) return NO_CARDS;
  return waiting > 0
    ? { text: t("학습할 카드 {0}장", { 0: formatNumber(waiting) }), className: "bg-primary-soft text-primary" }
    : { text: t("오늘 완료"), className: "bg-success-soft text-success-ink" };
}

function OptionRow({ option }: { option: PickerOption }) {
  const content = (
    <>
      {option.icon && (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <Layers className="size-5" aria-hidden />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-extrabold break-words text-ink">{option.title}</span>
        <span className="text-xs text-ink-muted">{option.subtitle}</span>
      </span>
      {option.badge && (
        <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums", option.badge.className)}>
          {option.badge.text}
        </span>
      )}
      {!option.disabled && <ChevronRight className="size-4 shrink-0 text-ink-subtle" aria-hidden />}
    </>
  );
  const rowClass = "flex min-h-16 items-center gap-3 px-4 py-3 sm:px-5";

  if (option.disabled) {
    return <li className={cn(rowClass, "opacity-60")}>{content}</li>;
  }
  return (
    <li>
      <Link href={option.href} className={cn(rowClass, "transition-colors hover:bg-surface-subtle")}>
        {content}
      </Link>
    </li>
  );
}

/** 학습 시작 전 덱 고르기 (내 덱 순서대로). 간격 반복학습은 '모든 덱 함께'도 고를 수 있다 */
export function DeckPicker({ mode }: { mode: DeckPickerMode }) {
  const { decks, loading: libraryLoading, error: libraryError, reload: reloadLibrary } = useLibrary();
  const { summary, loading, error, reload } = useStudyOverview();

  let body: React.ReactNode;
  if (loading || libraryLoading) {
    body = <LoadingState />;
  } else if (error || libraryError || !summary) {
    body = (
      <div className="mx-auto w-full max-w-md px-4 py-10">
        <ErrorState
          onRetry={() => {
            void reload();
            void reloadLibrary();
          }}
        />
      </div>
    );
  } else if (decks.length === 0) {
    body = (
      <StudyMessage
        title={t("덱이 없어요")}
        description={t("덱을 먼저 만들어 주세요.")}
        actions={
          <Link href="/decks" className={buttonVariants()}>
            {t("내 덱으로")}
          </Link>
        }
      />
    );
  } else {
    const deckOptions = decks.map((deck): PickerOption => {
      const overview = summary.byDeck.get(deck.id);
      const cardCount = overview?.cardCount ?? 0;
      const languages = deckLanguages(deck.lang_front, deck.lang_back);
      if (mode === "review") {
        const waiting = overview?.queue.total ?? 0;
        return {
          key: deck.id,
          href: `/study/review?deck=${deck.id}`,
          title: deck.title,
          subtitle: t("{0} · 총 {1}단어", { 0: languages, 1: formatNumber(cardCount) }),
          badge: reviewBadge(cardCount, waiting),
          disabled: waiting === 0,
        };
      }
      const chapterCount = overview?.chapters.size ?? 0;
      const minCards = MIN_CARDS[mode];
      return {
        key: deck.id,
        href: `/study/${mode}?deck=${deck.id}`,
        title: deck.title,
        subtitle: t("{0} · 총 {1}단어{2}", { 0: languages, 1: formatNumber(cardCount), 2: chapterCount > 0 ? t(" · 챕터 {0}개", { 0: formatNumber(chapterCount) }) : "" }),
        badge:
          cardCount === 0
            ? NO_CARDS
            : cardCount < minCards
              ? { text: t("카드 {0}장부터", { 0: minCards }), className: "bg-surface-subtle text-ink-muted" }
              : null,
        disabled: cardCount < minCards,
      };
    });

    let options = deckOptions;
    if (mode === "review") {
      const totalCards = decks.reduce((sum, deck) => sum + (summary.byDeck.get(deck.id)?.cardCount ?? 0), 0);
      options = [
        {
          key: REVIEW_ALL_DECKS,
          href: `/study/review?deck=${REVIEW_ALL_DECKS}`,
          title: t("모든 덱 함께"),
          subtitle: t("덱 {0}개 · 총 {1}단어", { 0: formatNumber(decks.length), 1: formatNumber(totalCards) }),
          badge: reviewBadge(totalCards, summary.total.total),
          disabled: summary.total.total === 0,
          icon: true,
        },
        ...deckOptions,
      ];
    }

    body = (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-6 sm:gap-5 sm:px-6 sm:py-10">
        <h2 className="text-lg font-extrabold text-ink">{t("학습할 덱을 골라 주세요")}</h2>
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
          {options.map((option) => (
            <OptionRow key={option.key} option={option} />
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <StudyTopBar title={STUDY_MODE_LABELS[mode]} closeHref="/" />
      {body}
    </div>
  );
}
