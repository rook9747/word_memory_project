"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { DeckPicker } from "@/components/study/deck-picker";
import { FlashcardSession } from "@/components/study/flashcard-session";
import { MatchSession } from "@/components/study/match-session";
import { ReviewSession } from "@/components/study/review-session";
import { StudyMessage, StudyTopBar } from "@/components/study/study-chrome";
import { TestSession } from "@/components/study/test-session";
import { WriteSession } from "@/components/study/write-session";
import { buttonVariants } from "@/components/ui/button";
import { REVIEW_ALL_DECKS, STUDY_MODE_LABELS, STUDY_MODES, type StudyMode } from "@/lib/constants";
import { t } from "@/lib/i18n";

/** /study/[mode]: 모드와 ?deck= 에 맞는 학습 화면 */
export function StudyRouter() {
  const { mode } = useParams<{ mode: string }>();
  const deckId = useSearchParams().get("deck");

  if (mode === "review") {
    // 덱을 고르기 전이면 고르기 화면, '모든 덱 함께'면 전체 덱 학습
    if (!deckId) return <DeckPicker mode="review" />;
    const scope = deckId === REVIEW_ALL_DECKS ? null : deckId;
    return <ReviewSession key={deckId} deckId={scope} />;
  }
  if (mode === "flashcards") {
    if (!deckId) return <DeckPicker mode="flashcards" />;
    return <FlashcardSession key={deckId} deckId={deckId} />;
  }
  if (mode === "match") {
    if (!deckId) return <DeckPicker mode="match" />;
    return <MatchSession key={deckId} deckId={deckId} />;
  }
  if (mode === "test") {
    if (!deckId) return <DeckPicker mode="test" />;
    return <TestSession key={deckId} deckId={deckId} />;
  }
  if (mode === "write" || mode === "spell") return <WriteSession key={mode} mode={mode} deckId={deckId} />;

  const known = (STUDY_MODES as readonly string[]).includes(mode);
  const label = known ? STUDY_MODE_LABELS[mode as StudyMode] : t("학습");
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <StudyTopBar title={label} closeHref={deckId ? `/decks/${deckId}` : "/decks"} />
      <StudyMessage
        title={known ? t("{0}는 준비 중이에요", { 0: label }) : t("없는 학습 모드예요")}
        actions={
          <Link href={deckId ? `/decks/${deckId}` : "/decks"} className={buttonVariants({ variant: "secondary" })}>
            {t("돌아가기")}
          </Link>
        }
      />
    </div>
  );
}
