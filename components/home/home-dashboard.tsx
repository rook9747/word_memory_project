"use client";

import { Clock, Flame, Layers, Play } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useState } from "react";
import { ErrorState, LoadingState } from "@/components/common/page-state";
import { DeckFormDialog } from "@/components/deck/deck-form-dialog";
import { DeckSourceGuide } from "@/components/deck/deck-source-guide";
import { DailyMissions } from "@/components/home/daily-missions";
import { HomeFooter } from "@/components/home/home-footer";
import { HomeRanking } from "@/components/home/home-ranking";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useLibrary } from "@/contexts/LibraryContext";
import { useStudyOverview } from "@/hooks/use-study-overview";
import { DAILY_GOAL_REVIEWS } from "@/lib/constants";
import { loadLastStudiedDeckId } from "@/lib/data";
import { displayStreak } from "@/lib/day";
import { formatNumber } from "@/lib/format";
import { NO_CARDS_TITLE, streakMessage } from "@/lib/streak-messages";
import { t } from "@/lib/i18n";

const RING_RADIUS = 45;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
// 첫 화면 큰 카드의 제목 · 설명 · 버튼 줄 (빈 덱 · 다 끝냄 · 학습할 카드 있음 세 경우 공통)
const HERO_TITLE = "text-2xl leading-tight font-extrabold tracking-tight text-balance text-ink sm:text-3xl xl:text-4xl";
const HERO_TEXT = "mt-3 text-sm leading-relaxed text-pretty text-ink-muted sm:text-base";
const HERO_ACTIONS = "flex flex-wrap items-center gap-3 pt-6";

/** 일일 목표 링: 오늘 FSRS 복습 횟수 / 목표. 목표에 닿으면 submit_review가 하루 한 번 보상을 준다 */
function GoalRing({ done, streakText }: { done: number; streakText: string }) {
  const goal = DAILY_GOAL_REVIEWS;
  const achieved = done >= goal;
  const progress = Math.min(done / goal, 1);
  return (
    // 옆 글 · 버튼이 가운데 맞춤이라, '목표까지 N회' 줄을 뺀 뒤에도 카드 높이를 예전(약 256px)과 같게 둔다
    <div className="flex shrink-0 flex-col items-center justify-center gap-4 rounded-2xl border border-border bg-canvas px-8 py-6 sm:min-h-64">
      <div
        role="progressbar"
        aria-label={t("일일 목표")}
        aria-valuemin={0}
        aria-valuemax={goal}
        aria-valuenow={Math.min(done, goal)}
        aria-valuetext={t("{0} / {1}회", { 0: formatNumber(done), 1: formatNumber(goal) })}
        className="relative size-32 sm:size-36"
      >
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r={RING_RADIUS} fill="none" strokeWidth="10" className="stroke-border" />
          {progress > 0 && (
            <circle
              cx="50"
              cy="50"
              r={RING_RADIUS}
              fill="none"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={RING_LENGTH}
              strokeDashoffset={RING_LENGTH * (1 - progress)}
              className={achieved ? "stroke-success" : "stroke-primary"}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs font-semibold text-ink-subtle">{t("일일 목표")}</span>
          <span className="text-3xl leading-tight font-extrabold text-ink tabular-nums">{formatNumber(done)}</span>
          <span className="text-xs font-semibold text-ink-subtle tabular-nums">{t("/ {0}회", { 0: formatNumber(goal) })}</span>
        </div>
      </div>
      <div className="flex flex-col items-center gap-1">
        {achieved && <p className="text-sm font-bold text-success-ink">{t("오늘 목표 달성")}</p>}
        <div className="flex items-center gap-1.5 text-sm font-bold text-coin-ink">
          <Flame className="size-4 fill-streak text-streak" aria-hidden />
          <span>{streakText}</span>
        </div>
      </div>
    </div>
  );
}

export function HomeDashboard() {
  const router = useRouter();
  const { profile } = useAuth();
  const { decks, loading: libraryLoading, error: libraryError, reload: reloadLibrary } = useLibrary();
  const { summary, loading, error, reload } = useStudyOverview();
  const [lastDeckId, setLastDeckId] = useState<string | null>(null);
  const [deckDialogOpen, setDeckDialogOpen] = useState(false);

  useEffect(() => {
    loadLastStudiedDeckId()
      .then(setLastDeckId)
      .catch(() => setLastDeckId(null));
  }, []);

  if (loading || libraryLoading) return <LoadingState />;
  if (error || libraryError || !summary || !profile) {
    return (
      <ErrorState
        onRetry={() => {
          void reload();
          void reloadLibrary();
        }}
      />
    );
  }

  const streak = displayStreak(profile.streak, profile.last_study_date);
  // 불꽃 문구와 큰 제목은 내 프로필 아이콘의 캐릭터 · 같은 구간에서 (아이콘을 바꾸면 프로필이 다시 읽혀 바로 바뀜)
  const message = streakMessage(profile.icon, streak);
  const streakText = message.streak.replaceAll("{n}", formatNumber(streak));
  const lastDeck = decks.find((deck) => deck.id === lastDeckId) ?? null;
  const total = summary.total;
  const retention = Math.round(profile.desired_retention * 100);

  let hero: React.ReactNode;
  if (decks.length === 0) {
    hero = (
      <>
        <h1 className={HERO_TITLE}>{t("첫 단어 덱을 만들어 보세요")}</h1>
        <p className={HERO_TEXT}>
          {t("처음이라면 덱 생성 후 업적을 하나씩 깨 봐요.")}
        </p>
        <div className={HERO_ACTIONS}>
          <Button size="lg" onClick={() => setDeckDialogOpen(true)} data-icon="inline-start">
            <Layers className="size-5" />{t("덱 만들기")}
          </Button>
        </div>
      </>
    );
  } else if (total.total === 0) {
    hero = (
      <>
        <h1 className={HERO_TITLE}>{NO_CARDS_TITLE}</h1>
        <p className={HERO_TEXT}>
          {t("다음 복습 때 다시 만나요. 더 보고 싶다면 덱에서 플래시카드로 넘겨 보세요.")}
        </p>
        <div className={HERO_ACTIONS}>
          <Link href="/decks" className={buttonVariants({ variant: "secondary", size: "lg" })}>
            {t("내 덱 보기")}
          </Link>
        </div>
      </>
    );
  } else {
    hero = (
      <>
        <h1 className={HERO_TITLE}>
          {message.title.split(t("{c}장")).map((part, index) => (
            <Fragment key={index}>
              {index > 0 && <span className="text-primary tabular-nums">{t("{0}장", { 0: formatNumber(total.total) })}</span>}
              {part}
            </Fragment>
          ))}
        </h1>
        {/* 기한 지난 복습 카드도 학습 대기중으로 세서 합이 제목의 총 장수와 맞게 한다 */}
        <p className={HERO_TEXT}>
          {t("학습 대기중 {0}장 · 신규 카드 {1}장 순서로 준비했어요.", { 0: formatNumber(total.due + total.learning), 1: formatNumber(total.new) })}
        </p>
        <div className={HERO_ACTIONS}>
          <Link href="/study/review" className={buttonVariants({ size: "lg" })} data-icon="inline-start">
            <Play className="size-5 fill-current" aria-hidden />
            {t("지금 학습 시작하기")}
          </Link>
          {lastDeck && (
            <Link
              href={`/study/review?deck=${lastDeck.id}`}
              className={buttonVariants({ variant: "secondary", size: "lg", className: "max-w-full" })}
            >
              <span className="truncate">{t("이어하기 ({0})", { 0: lastDeck.title })}</span>
            </Link>
          )}
        </div>
      </>
    );
  }

  return (
    <>
      <section className="flex flex-col justify-between gap-8 rounded-2xl border border-border bg-surface p-7 sm:flex-row sm:items-center sm:p-10 lg:px-12">
        <div className="flex max-w-2xl min-w-0 flex-col">
          <div className="mb-5 flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1.5 text-sm font-bold text-primary">
              <Clock className="size-4" aria-hidden />
              {t("FSRS 간격 반복학습")}
            </span>
            <span className="text-sm font-semibold text-ink-muted tabular-nums">{t("목표 기억률 {0}%", { 0: retention })}</span>
          </div>
          {hero}
        </div>
        <GoalRing done={summary.todayReviews} streakText={streakText} />
      </section>
      {/* 본문 간격(gap-8) 안에 선을 넣어 위아래 간격은 예전과 같게 */}
      {/* 구분선 위아래 간격 32px (이전: -my-4 → 16px) */}
      {decks.length === 0 && <DeckSourceGuide onCreateDeck={() => setDeckDialogOpen(true)} />}
      <hr className="border-border" />
      <DailyMissions />
      <hr className="border-border" />
      <HomeRanking />
      <HomeFooter />
      <DeckFormDialog
        open={deckDialogOpen}
        onOpenChange={setDeckDialogOpen}
        onSaved={(deck) => deck && router.push(`/decks/${deck.id}/edit`)}
      />
    </>
  );
}
