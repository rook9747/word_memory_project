"use client";

import { cn } from "cn";
import { ArrowLeftRight, ChevronLeft, ChevronRight, RotateCcw, Shuffle, Star } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useEffectEvent, useMemo, useState } from "react";
import { toast } from "sonner";
import { ErrorState, LoadingState } from "@/components/common/page-state";
import { ExampleBlock } from "@/components/common/examples";
import { SimpleSelect } from "@/components/common/simple-select";
import { isTypingTarget, StudyMessage, StudyTopBar, TtsButton } from "@/components/study/study-chrome";
import { Button, buttonVariants } from "@/components/ui/button";
import { useDeckData } from "@/hooks/use-deck-data";
import { saveLastChapter, useLastChapter } from "@/hooks/use-last-chapter";
import { useTts } from "@/hooks/use-tts";
import { CHAPTER_LABEL } from "@/lib/constants";
import { toggleStar, toUserMessage } from "@/lib/data";
import { formatNumber } from "@/lib/format";
import { withStarred } from "@/lib/fsrs";
import type { CardRow } from "@/lib/types";
import { listChapters } from "@/lib/write-quiz";
import { t } from "@/lib/i18n";

function shuffled<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const ALL_CHAPTERS = "all";

/** 고른 챕터의 카드 id (null = 전체) */
function idsInChapter(cards: readonly CardRow[], chapter: number | null): string[] {
  return cards.filter((card) => chapter === null || card.chapter === chapter).map((card) => card.id);
}

/** 플래시카드: 뒤집기 · 셔플 · 별표 · 앞/뒤 바꾸기 · 발음 · 챕터 고르기 */
export function FlashcardSession({ deckId }: { deckId: string }) {
  const { deck, cards, states, setStates, loading, error, notFound, reload } = useDeckData(deckId);
  const { supported, say, autoplay } = useTts();
  const [order, setOrder] = useState<string[] | null>(null);
  const [isShuffled, setIsShuffled] = useState(false);
  const [swapped, setSwapped] = useState(false);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [starBusy, setStarBusy] = useState(false);
  // 고른 범위: undefined = 아직 안 고름 (이 덱에서 마지막으로 고른 챕터, 없으면 전체)
  const [choice, setChoice] = useState<number | typeof ALL_CHAPTERS | undefined>(undefined);
  const lastChapter = useLastChapter(deckId);

  const cardsById = useMemo(() => new Map((cards ?? []).map((card) => [card.id, card])), [cards]);
  const chapters = useMemo(() => listChapters(cards ?? []), [cards]);
  const wanted = choice ?? lastChapter ?? ALL_CHAPTERS;
  const chapter = wanted !== ALL_CHAPTERS && chapters.some((item) => item.chapter === wanted) ? wanted : null;
  // 끝 화면의 '다음 챕터' (전체를 봤거나 마지막 챕터면 없음)
  const nextChapter = chapter === null ? null : (chapters.find((item) => item.chapter > chapter)?.chapter ?? null);
  const baseOrder = useMemo(() => idsInChapter(cards ?? [], chapter), [cards, chapter]);
  const ids = order ?? baseOrder;
  const finished = ids.length > 0 && index >= ids.length;
  const current = finished ? null : (cardsById.get(ids[index]) ?? null);
  const starred = current ? (states.get(current.id)?.starred ?? false) : false;

  // 단어 면이 보일 때(카드가 바뀌거나 뒤집어서) 단어를 한 번 읽는다
  const speakWord = useEffectEvent(() => {
    if (current && deck && autoplay) say(current.front, deck.lang_front);
  });
  const wordKey = current && (swapped ? flipped : !flipped) ? current.id : null;
  useEffect(() => {
    if (wordKey) speakWord();
  }, [wordKey]);

  const go = useCallback(
    (delta: number) => {
      setFlipped(false);
      setIndex((value) => Math.min(Math.max(value + delta, 0), ids.length));
    },
    [ids.length],
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (isTypingTarget(event.target) || finished) return;
      if (event.code === "Space") {
        event.preventDefault();
        setFlipped((value) => !value);
      } else if (event.key === "ArrowRight") go(1);
      else if (event.key === "ArrowLeft") go(-1);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [go, finished]);

  async function handleStar() {
    if (!current) return;
    setStarBusy(true);
    try {
      const next = await toggleStar(current.id);
      setStates(withStarred(states, current.id, next));
    } catch (err) {
      toast.error(toUserMessage(err, t("별표를 바꾸지 못했어요.")));
    } finally {
      setStarBusy(false);
    }
  }

  function toggleShuffle() {
    const next = !isShuffled;
    setIsShuffled(next);
    setOrder(next ? shuffled(baseOrder) : null);
    setIndex(0);
    setFlipped(false);
  }

  /** 챕터를 바꾸면 그 챕터 처음부터 (셔플 중이면 새로 섞는다) */
  function changeChapter(value: string) {
    const next = value === ALL_CHAPTERS ? null : Number(value);
    setChoice(next ?? ALL_CHAPTERS);
    if (next !== null) saveLastChapter(deckId, next);
    setOrder(isShuffled ? shuffled(idsInChapter(cards ?? [], next)) : null);
    setIndex(0);
    setFlipped(false);
  }

  const closeHref = `/decks/${deckId}`;

  if (loading) return <LoadingState />;
  if (error) return <ErrorState onRetry={reload} />;
  if (notFound || !deck || !cards) {
    return (
      <StudyMessage
        title={t("덱을 찾을 수 없어요")}
        actions={
          <Link href="/decks" className={buttonVariants()}>
            {t("내 덱으로")}
          </Link>
        }
      />
    );
  }

  const shownText = current ? (swapped ? current.back : current.front) : "";
  const hiddenText = current ? (swapped ? current.front : current.back) : "";
  // 지금 보이는 면이 단어(앞면)인지: 발음은 보이는 면의 언어로 읽는다
  const showingFront = swapped ? flipped : !flipped;

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <StudyTopBar
        title={t("플래시카드 · {0}", { 0: deck.title })}
        closeHref={closeHref}
        right={
          ids.length > 0 && (
            <span className="pr-2 text-xs font-bold text-ink-muted tabular-nums">
              {formatNumber(Math.min(index + 1, ids.length))} / {formatNumber(ids.length)}
            </span>
          )
        }
      />

      {cards.length === 0 ? (
        <StudyMessage
          title={t("카드가 없어요")}
          description={t("단어를 먼저 넣어 주세요.")}
          actions={
            <Link href={`/decks/${deckId}/edit`} className={buttonVariants()}>
              {t("단어 넣기")}
            </Link>
          }
        />
      ) : finished ? (
        <StudyMessage
          title={chapter === null ? t("덱을 한 바퀴 다 봤어요") : t("챕터를 한 바퀴 다 봤어요")}
          description={t("{0}{1}장을 넘겨 봤어요.", { 0: chapter === null ? "" : `${CHAPTER_LABEL} ${chapter} · `, 1: formatNumber(ids.length) })}
          actions={
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  setIndex(0);
                  setFlipped(false);
                }}
                data-icon="inline-start"
              >
                <RotateCcw />
                {t("처음부터")}
              </Button>
              {nextChapter !== null && (
                <Button onClick={() => changeChapter(String(nextChapter))} data-icon="inline-end">
                  {t("다음 챕터 ({0} {1})", { 0: CHAPTER_LABEL, 1: nextChapter })}
                  <ChevronRight />
                </Button>
              )}
              <Link href={`/study/review?deck=${deckId}`} className={buttonVariants()}>
                {t("FSRS 간격 반복학습 시작")}
              </Link>
            </>
          }
        />
      ) : (
        current && (
          <>
            <div className="mx-auto flex w-full max-w-2xl flex-wrap items-center justify-center gap-2 px-4 pt-4">
              {chapters.length > 0 && (
                <SimpleSelect
                  id="flashcard-chapter"
                  aria-label={t("챕터 고르기")}
                  value={chapter === null ? ALL_CHAPTERS : String(chapter)}
                  onValueChange={changeChapter}
                  options={[
                    { value: ALL_CHAPTERS, label: t("전체 · {0}장", { 0: formatNumber(cards.length) }) },
                    ...chapters.map((item) => ({
                      value: String(item.chapter),
                      label: t("{0} {1} · {2}장", { 0: CHAPTER_LABEL, 1: item.chapter, 2: formatNumber(item.count) }),
                    })),
                  ]}
                  className="h-8 w-auto min-w-40 rounded-full text-xs font-bold"
                />
              )}
              <Button
                variant={isShuffled ? "default" : "outline"}
                size="sm"
                onClick={toggleShuffle}
                aria-pressed={isShuffled}
                data-icon="inline-start"
              >
                <Shuffle />
                {t("셔플")}
              </Button>
              <Button
                variant={swapped ? "default" : "outline"}
                size="sm"
                onClick={() => {
                  setSwapped((value) => !value);
                  setFlipped(false);
                }}
                aria-pressed={swapped}
                data-icon="inline-start"
              >
                <ArrowLeftRight />
                {t("앞/뒤 바꾸기")}
              </Button>
            </div>

            <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-4">
              <div
                role="button"
                tabIndex={0}
                aria-label={flipped ? t("앞면 보기") : t("뒷면 보기")}
                onClick={() => setFlipped((value) => !value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") setFlipped((value) => !value);
                }}
                className="relative flex flex-1 cursor-pointer flex-col rounded-2xl border border-border bg-surface p-6 text-center select-none"
              >
                <div className="absolute top-2 right-2 flex items-center">
                  <TtsButton
                    supported={supported}
                    onSpeak={() => (showingFront ? say(current.front, deck.lang_front) : say(current.back, deck.lang_back))}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={(event) => {
                      event.stopPropagation();
                      void handleStar();
                    }}
                    disabled={starBusy}
                    aria-label={starred ? t("별표 해제") : t("별표")}
                    aria-pressed={starred}
                    className={cn(starred ? "text-coin" : "text-ink-subtle")}
                  >
                    <Star className={cn("size-5", starred && "fill-coin")} />
                  </Button>
                </div>
                {/* 단어와 뜻이 앞·뒷면에서 같은 높이에 오도록: 위 절반의 바닥에 맞추고 예문은 아래 절반에 둔다 */}
                <div className="flex flex-1 basis-0 flex-col items-center justify-end gap-4">
                  <p className="text-xs font-bold text-ink-subtle">{flipped ? t("뒷면") : t("앞면")}</p>
                  <p className="text-3xl font-extrabold break-words whitespace-pre-line text-ink sm:text-4xl">
                    {flipped ? hiddenText : shownText}
                  </p>
                </div>
                <div className="flex flex-1 basis-0 flex-col items-center gap-4 pt-4">
                  {flipped && <ExampleBlock example={current.example} headword={current.front} />}
                  {flipped && current.note && <p className="text-xs break-words text-ink-subtle">{t("메모: {0}", { 0: current.note })}</p>}
                </div>
              </div>
            </div>

            <div className="sticky bottom-0 border-t border-border bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div className="mx-auto grid w-full max-w-2xl grid-cols-[auto_1fr_auto] gap-2">
                <Button variant="outline" size="icon-lg" onClick={() => go(-1)} disabled={index === 0} aria-label={t("이전 카드")}>
                  <ChevronLeft className="size-5" />
                </Button>
                <Button variant="secondary" size="lg" onClick={() => setFlipped((value) => !value)}>
                  {t("뒤집기")}{" "}<span className="hidden text-xs font-medium text-ink-muted sm:inline">{t("(스페이스)")}</span>
                </Button>
                <Button size="icon-lg" onClick={() => go(1)} aria-label={t("다음 카드")}>
                  <ChevronRight className="size-5" />
                </Button>
              </div>
            </div>
          </>
        )
      )}
    </div>
  );
}
