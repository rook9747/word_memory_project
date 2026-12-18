"use client";

import { cn } from "cn";
import { Check, ChevronRight, LoaderCircle, Repeat, SlidersHorizontal, Star } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { CHAPTER_LABEL, WRITE_MODE_LABELS, type WriteMode } from "@/lib/constants";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";

/** 카드별 첫 시도 결과 */
export type WriteResultItem = {
  cardId: string;
  front: string;
  back: string;
  correct: boolean;
  given: string;
  gaveUp: boolean;
  hintUsed: boolean;
};

export type SaveState = "idle" | "saving" | "saved" | "failed";

export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  return minutes > 0 ? t("{0}분 {1}초", { 0: formatNumber(minutes), 1: total % 60 }) : t("{0}초", { 0: total });
}

function HintBadge() {
  return <Badge className="bg-primary-soft font-bold text-primary">{t("힌트 사용")}</Badge>;
}

function SaveStatus({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  if (state === "saved") {
    return (
      <p role="status" className="flex items-center gap-1.5 text-xs font-semibold text-success-ink">
        <Check className="size-3.5" aria-hidden />
        {t("학습 기록을 저장했어요")}
      </p>
    );
  }
  if (state === "failed") {
    return (
      <div role="status" className="flex items-center gap-2 text-xs font-semibold text-ink-muted">
        {t("기록을 저장하지 못했어요")}
        <Button size="xs" variant="outline" onClick={onRetry}>
          {t("다시 저장")}
        </Button>
      </div>
    );
  }
  return (
    <p role="status" className="flex items-center gap-1.5 text-xs font-semibold text-ink-subtle">
      <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
      {t("기록 저장 중…")}
    </p>
  );
}

/** 결과: 정답률 · 시간 · 힌트 사용 · 틀린 단어 */
export function WriteResult({
  mode,
  deckId,
  chapter,
  nextChapter,
  onNextChapter,
  items,
  durationS,
  saveState,
  onRetrySave,
  onRetryWrong,
  onSetup,
  onStarWrong,
  starBusy,
  unstarredWrongCount,
}: {
  mode: WriteMode;
  deckId: string;
  /** 챕터 범위로 풀었으면 그 챕터 */
  chapter: number | null;
  /** 이어서 풀 다음 챕터 (마지막 챕터거나 챕터 범위가 아니면 null) */
  nextChapter: number | null;
  onNextChapter: () => void;
  items: WriteResultItem[];
  durationS: number;
  saveState: SaveState;
  onRetrySave: () => void;
  onRetryWrong: () => void;
  /** 설정 화면으로 돌아가기 */
  onSetup: () => void;
  onStarWrong: () => void;
  starBusy: boolean;
  unstarredWrongCount: number;
}) {
  const total = items.length;
  const correct = items.filter((item) => item.correct).length;
  const wrong = items.filter((item) => !item.correct);
  const hintedCorrect = items.filter((item) => item.correct && item.hintUsed);
  const hintCount = items.filter((item) => item.hintUsed).length;
  const rate = total > 0 ? Math.round((correct / total) * 100) : 0;
  const stats = [
    { label: t("맞힘"), value: `${formatNumber(correct)} / ${formatNumber(total)}` },
    { label: t("시간"), value: formatDuration(durationS) },
    { label: t("힌트 사용"), value: t("{0}개", { 0: formatNumber(hintCount) }) },
  ];

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-6 sm:gap-6 sm:px-6 sm:py-10">
      <section className="flex flex-col items-center gap-5 rounded-2xl border border-border bg-surface p-6 text-center sm:p-8">
        <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-bold text-primary">
          {t("{0} 결과", { 0: WRITE_MODE_LABELS[mode] })}{chapter !== null && ` · ${CHAPTER_LABEL} ${chapter}`}
        </span>
        <div>
          <p className="text-5xl font-extrabold text-ink tabular-nums">{rate}%</p>
          <p className="mt-1 text-sm font-bold text-ink-muted">{t("정답률 (첫 시도 기준)")}</p>
        </div>
        <dl className="grid w-full grid-cols-3 gap-2">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-xl bg-canvas px-2 py-3">
              <dt className="text-[11px] font-bold text-ink-subtle">{stat.label}</dt>
              <dd className="mt-0.5 text-sm font-extrabold text-ink tabular-nums">{stat.value}</dd>
            </div>
          ))}
        </dl>
        <SaveStatus state={saveState} onRetry={onRetrySave} />
      </section>

      {wrong.length > 0 && (
        <section className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <h2 className="text-sm font-extrabold text-ink">{t("틀린 단어 {0}", { 0: formatNumber(wrong.length) })}</h2>
          <div className="hidden grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)] gap-3 border-b border-border pb-2 text-[11px] font-bold text-ink-subtle sm:grid">
            <span>{t("내 답")}</span>
            <span>{t("정답")}</span>
            <span>{t("뜻")}</span>
          </div>
          <ul className="divide-y divide-border">
            {wrong.map((item) => (
              <li
                key={item.cardId}
                className="grid grid-cols-2 gap-x-3 gap-y-1 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)]"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-ink-subtle sm:hidden">{t("내 답")}</p>
                  <p className={cn("text-sm font-bold break-words", item.gaveUp ? "text-ink-subtle" : "font-mono text-error-ink")}>
                    {item.gaveUp ? t("모르겠어요") : item.given}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-ink-subtle sm:hidden">{t("정답")}</p>
                  <p className="font-mono text-sm font-extrabold break-words text-primary">{item.front}</p>
                </div>
                <div className="col-span-2 flex min-w-0 flex-col items-start gap-1 sm:col-span-1">
                  <p className="text-sm break-words whitespace-pre-line text-ink-muted">{item.back}</p>
                  {item.hintUsed && <HintBadge />}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {hintedCorrect.length > 0 && (
        <section className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-ink">
            {t("힌트를 쓰고 맞힌 단어 {0}", { 0: formatNumber(hintedCorrect.length) })}
            <HintBadge />
          </h2>
          <ul className="divide-y divide-border">
            {hintedCorrect.map((item) => (
              <li key={item.cardId} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2.5">
                <span className="font-mono text-sm font-extrabold break-words text-ink">{item.front}</span>
                <span className="text-sm break-words text-ink-muted">{item.back}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-2 gap-2">
        {nextChapter !== null && (
          <Button size="lg" onClick={onNextChapter} data-icon="inline-end" className="col-span-2">
            {t("다음 챕터 ({0} {1})", { 0: CHAPTER_LABEL, 1: nextChapter })}
            <ChevronRight />
          </Button>
        )}
        <Button size="lg" onClick={onRetryWrong} disabled={wrong.length === 0} data-icon="inline-start">
          <Repeat />
          {t("틀린 것만 다시")}
        </Button>
        <Button size="lg" variant="secondary" onClick={onSetup} data-icon="inline-start">
          <SlidersHorizontal />
          {t("다시 설정하기")}
        </Button>
        <Button
          size="lg"
          variant="outline"
          onClick={onStarWrong}
          disabled={unstarredWrongCount === 0 || starBusy}
          data-icon="inline-start"
        >
          <Star />
          {starBusy ? t("별표하는 중…") : wrong.length > 0 && unstarredWrongCount === 0 ? t("별표 완료") : t("틀린 단어 별표")}
        </Button>
        <Link href={`/decks/${deckId}`} className={buttonVariants({ variant: "outline", size: "lg" })}>
          {t("덱으로")}
        </Link>
      </div>
    </div>
  );
}
