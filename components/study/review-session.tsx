"use client";

import { cn } from "cn";
import { Pencil, Star } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ErrorState, LoadingState } from "@/components/common/page-state";
import { ExampleBlock } from "@/components/common/examples";
import { CardEditDialog } from "@/components/deck/card-edit-dialog";
import { isTypingTarget, StudyMessage, StudyTopBar, TtsButton } from "@/components/study/study-chrome";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useLibrary } from "@/contexts/LibraryContext";
import { useTts } from "@/hooks/use-tts";
import { CARD_STATE_LABELS, CARD_STATES, DEFAULT_LANG_FRONT, RATING_LABELS } from "@/lib/constants";
import { loadCards, loadStates, loadTodayLogs, submitReview, toggleStar, toUserMessage } from "@/lib/data";
import { displayStreak, seoulDate } from "@/lib/day";
import { formatNumber } from "@/lib/format";
import {
  cardToNextState,
  createScheduler,
  formatInterval,
  nextStateToRow,
  previewRatings,
  rowToCard,
  withStarred,
  type Grade,
} from "@/lib/fsrs";
import { buildQueue, countToday, pickNext, type PendingCard } from "@/lib/queue";
import type { CardRow, CardStateRow } from "@/lib/types";
import { t } from "@/lib/i18n";

const DAY_MS = 24 * 60 * 60 * 1000;

const RATING_TONES: Record<Grade, string> = {
  1: "bg-streak-soft text-coin-ink",
  2: "bg-coin-soft text-coin-ink",
  3: "bg-success-soft text-success-ink",
  4: "bg-xp-soft text-xp-ink",
};

type Session = {
  queue: string[];
  pending: PendingCard[];
  current: string | null;
  reviewed: number;
};

type Loaded = {
  cardsById: Map<string, CardRow>;
  /** 이 범위(덱 또는 전체)에서 다음 기한 (오늘 볼 카드가 없을 때 안내용) */
  nextDueMs: number | null;
  /** 불러온 시각: 오늘 볼 카드가 없다는 안내는 불러온 직후에 나오므로 남은 시간을 이 시각부터 센다 */
  loadedAtMs: number;
};

/** 간격 반복 복습: 오늘의 큐, 4단계 평가(다음 복습 간격 미리보기), 단축키(스페이스·1~4), 바로 수정 */
export function ReviewSession({ deckId }: { deckId: string | null }) {
  const { profile, refreshProfile, checkAchievements } = useAuth();
  const { decks, loading: libraryLoading } = useLibrary();
  const { supported, say, autoplay } = useTts();

  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [states, setStates] = useState<Map<string, CardStateRow>>(() => new Map());
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [starBusy, setStarBusy] = useState(false);
  const [editing, setEditing] = useState<CardRow | null>(null);
  const shownAtRef = useRef(0);

  // 학습 중 설정이 바뀌어도 세션을 다시 만들지 않도록 처음 값으로 고정 (AuthGate가 profile을 보장)
  const profileRef = useRef(profile);
  const [scheduler] = useState(() =>
    createScheduler({
      desiredRetention: profile?.desired_retention ?? 0.9,
      learningSteps: profile?.learning_steps ?? ["1m", "10m"],
    }),
  );

  // 카드 · 상태 · 오늘 기록으로 오늘의 큐를 만든다 (상태는 바꾸지 않고 결과만 돌려준다)
  const fetchSession = useCallback(async () => {
    const currentProfile = profileRef.current;
    if (!currentProfile) return null;
    const [cards, loadedStates, logs] = await Promise.all([
      loadCards(deckId ?? undefined),
      loadStates(),
      loadTodayLogs(seoulDate()),
    ]);
    const now = new Date();
    const nowMs = now.getTime();
    const { newDone, reviewDone } = countToday(logs);
    const { entries } = buildQueue({
      cards,
      states: loadedStates,
      now,
      newLimit: currentProfile.daily_new_limit,
      reviewLimit: currentProfile.daily_review_limit,
      todayNewDone: newDone,
      todayReviewDone: reviewDone,
    });

    // 아직 기한 전인 학습 중 카드는 세션 끝에 미리 볼 수 있게 대기열에 둔다
    const pending: PendingCard[] = [];
    let nextDueMs: number | null = null;
    for (const card of cards) {
      const state = loadedStates.get(card.id);
      if (!state || state.state === CARD_STATES.New) continue;
      const due = Date.parse(state.due);
      if (due <= nowMs) continue;
      if (nextDueMs === null || due < nextDueMs) nextDueMs = due;
      if (state.state === CARD_STATES.Learning || state.state === CARD_STATES.Relearning) {
        pending.push({ id: card.id, due });
      }
    }

    const first = pickNext(
      entries.map((entry) => entry.card.id),
      pending,
      nowMs,
    );
    return {
      loaded: { cardsById: new Map(cards.map((card) => [card.id, card])), nextDueMs, loadedAtMs: nowMs },
      states: loadedStates,
      session: { queue: first.queue, pending: first.pending, current: first.current, reviewed: 0 },
    };
  }, [deckId]);

  const applySession = useCallback((next: Awaited<ReturnType<typeof fetchSession>>) => {
    if (!next) return;
    setLoaded(next.loaded);
    setStates(next.states);
    setSession(next.session);
    setRevealed(false);
    shownAtRef.current = performance.now();
  }, []);

  // 처음 불러오기: 결과가 온 뒤에만 상태를 바꾼다 (화면을 떠났으면 버림)
  useEffect(() => {
    let active = true;
    fetchSession().then(
      (next) => active && applySession(next),
      () => active && setError(true),
    );
    return () => {
      active = false;
    };
  }, [fetchSession, applySession]);

  // 오류 화면의 '다시 시도'
  const load = useCallback(async () => {
    setError(false);
    try {
      applySession(await fetchSession());
    } catch {
      setError(true);
    }
  }, [fetchSession, applySession]);

  // 헤더의 코인·XP·스트릭을 최신으로
  useEffect(() => () => void refreshProfile(), [refreshProfile]);
  const finished = session !== null && session.current === null;
  useEffect(() => {
    if (finished && session && session.reviewed > 0) void refreshProfile();
  }, [finished, session, refreshProfile]);

  const current = session?.current && loaded ? (loaded.cardsById.get(session.current) ?? null) : null;
  const currentState = current ? (states.get(current.id) ?? null) : null;
  const currentDeck = current ? decks.find((deck) => deck.id === current.deck_id) : undefined;

  // 새 카드가 나오면 단어를 한 번 읽는다 (같은 카드가 다시 나와도 평가 횟수로 구분, 음성 목록이 늦게 와도 다시 읽지 않음)
  const speakCurrent = useEffectEvent(() => {
    if (current && autoplay) say(current.front, currentDeck?.lang_front ?? DEFAULT_LANG_FRONT);
  });
  const shownKey = current ? `${current.id}:${session?.reviewed ?? 0}` : null;
  useEffect(() => {
    if (shownKey) speakCurrent();
  }, [shownKey]);

  const previews = useMemo(() => {
    if (!current || !revealed) return null;
    const now = new Date();
    return previewRatings(scheduler, rowToCard(currentState, now), now);
  }, [current, currentState, revealed, scheduler]);

  const reveal = useCallback(() => {
    if (current) setRevealed(true);
  }, [current]);

  const rate = useCallback(
    async (grade: Grade) => {
      if (!session?.current || !current || !revealed || submitting) return;
      const id = session.current;
      const now = new Date();
      // 버튼에 보여준 미리보기 결과를 그대로 저장한다 (다시 계산하면 퍼즈 값이 달라져 표시와 어긋남)
      const nextCard =
        previews?.find((preview) => preview.grade === grade)?.card ??
        scheduler.next(rowToCard(currentState, now), now, grade).card;
      const nextState = cardToNextState(nextCard);
      setSubmitting(true);
      let goalCoins = 0;
      let goalXp = 0;
      try {
        const result = await submitReview({
          cardId: id,
          rating: grade,
          mode: "review",
          responseMs: performance.now() - shownAtRef.current,
          nextState,
        });
        goalCoins = result.goal_coins;
        goalXp = result.goal_xp;
      } catch (err) {
        toast.error(toUserMessage(err, t("저장하지 못했어요. 다시 눌러 주세요.")));
        setSubmitting(false);
        return;
      }
      if (goalCoins > 0 || goalXp > 0) {
        toast.success(t("일일 목표 달성! 코인 +{0} · XP +{1}", { 0: formatNumber(goalCoins), 1: formatNumber(goalXp) }));
        void refreshProfile();
      } else {
        // 복습 중에 달성한 업적(누적 복습 · 하루 복습 등)을 바로 알린다
        checkAchievements();
      }

      setStates((prev) => new Map(prev).set(id, nextStateToRow(id, nextState, currentState?.starred ?? false)));
      let pending = session.pending;
      const dueMs = nextCard.due.getTime();
      const stillLearning = nextCard.state === CARD_STATES.Learning || nextCard.state === CARD_STATES.Relearning;
      if (stillLearning && dueMs - now.getTime() < DAY_MS) pending = [...pending, { id, due: dueMs }];
      const picked = pickNext(session.queue, pending, Date.now());
      setSession({ queue: picked.queue, pending: picked.pending, current: picked.current, reviewed: session.reviewed + 1 });
      setRevealed(false);
      setSubmitting(false);
      shownAtRef.current = performance.now();
    },
    [session, current, currentState, revealed, submitting, scheduler, previews, refreshProfile, checkAchievements],
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (editing || isTypingTarget(event.target) || !current) return;
      if (event.code === "Space") {
        event.preventDefault();
        if (!revealed) reveal();
        return;
      }
      const grade = Number(event.key);
      if (revealed && grade >= 1 && grade <= 4) {
        event.preventDefault();
        void rate(grade as Grade);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editing, current, revealed, reveal, rate]);

  async function handleStar() {
    if (!current) return;
    setStarBusy(true);
    try {
      const next = await toggleStar(current.id);
      setStates((prev) => withStarred(prev, current.id, next));
    } catch (err) {
      toast.error(toUserMessage(err, t("별표를 바꾸지 못했어요.")));
    } finally {
      setStarBusy(false);
    }
  }

  const scopeDeck = deckId ? decks.find((deck) => deck.id === deckId) : null;
  const closeHref = deckId ? `/decks/${deckId}` : "/";
  const title = t("FSRS 간격 반복학습 · {0}", { 0: deckId ? (scopeDeck?.title ?? t("덱")) : t("전체 덱") });

  if (error) {
    return (
      <div className="flex min-h-dvh flex-col bg-canvas">
        <StudyTopBar title={title} closeHref={closeHref} />
        <div className="mx-auto w-full max-w-md px-4 py-10">
          <ErrorState onRetry={load} />
        </div>
      </div>
    );
  }
  if (!loaded || !session || libraryLoading) {
    return (
      <div className="flex min-h-dvh flex-col bg-canvas">
        <StudyTopBar title={title} closeHref={closeHref} />
        <LoadingState label={t("오늘의 복습 큐를 준비하는 중…")} />
      </div>
    );
  }
  if (deckId && !scopeDeck) {
    return (
      <div className="flex min-h-dvh flex-col bg-canvas">
        <StudyTopBar title={title} closeHref="/decks" />
        <StudyMessage
          title={t("덱을 찾을 수 없어요")}
          actions={
            <Link href="/decks" className={buttonVariants()}>
              {t("내 덱으로")}
            </Link>
          }
        />
      </div>
    );
  }

  const remaining = session.queue.length + session.pending.length + (session.current ? 1 : 0);

  let body: React.ReactNode;
  if (!current) {
    const streak = profile ? displayStreak(profile.streak, profile.last_study_date) : 0;
    const later = session.pending.length;
    if (session.reviewed > 0) {
      body = (
        <StudyMessage
          title={t("오늘 복습을 마쳤어요")}
          description={[
            t("{0}장을 복습했어요.", { 0: formatNumber(session.reviewed) }),
            streak > 0 ? t("{0}일 연속 학습 중이에요.", { 0: formatNumber(streak) }) : "",
            later > 0 ? t("학습 중인 카드 {0}장은 조금 뒤에 다시 나와요.", { 0: formatNumber(later) }) : "",
          ]
            .filter(Boolean)
            .join(" ")}
          actions={
            <>
              <Link href="/" className={buttonVariants({ variant: "secondary" })}>
                {t("홈으로")}
              </Link>
              {deckId && (
                <Link href={`/decks/${deckId}`} className={buttonVariants()}>
                  {t("덱으로")}
                </Link>
              )}
            </>
          }
        />
      );
    } else if (loaded.cardsById.size === 0) {
      body = (
        <StudyMessage
          title={t("복습할 카드가 없어요")}
          description={t("덱에 단어를 먼저 넣어 주세요.")}
          actions={
            <Link href={deckId ? `/decks/${deckId}/edit` : "/decks"} className={buttonVariants()}>
              {t("단어 넣기")}
            </Link>
          }
        />
      );
    } else {
      const waitMs = loaded.nextDueMs !== null ? loaded.nextDueMs - loaded.loadedAtMs : null;
      body = (
        <StudyMessage
          title={t("오늘 복습할 카드가 없어요")}
          description={
            waitMs !== null && waitMs > 0
              ? t("다음 복습은 {0} 뒤예요. 신규 카드 한도는 설정에서 바꿀 수 있어요.", { 0: formatInterval(waitMs) })
              : t("신규 카드 한도는 설정에서 바꿀 수 있어요.")
          }
          actions={
            <>
              <Link href="/settings" className={buttonVariants({ variant: "secondary" })}>
                {t("학습 설정")}
              </Link>
              {deckId && (
                <Link href={`/study/flashcards?deck=${deckId}`} className={buttonVariants()}>
                  {t("플래시카드로 보기")}
                </Link>
              )}
            </>
          }
        />
      );
    }
  } else {
    const lang = currentDeck?.lang_front ?? DEFAULT_LANG_FRONT;
    const starred = currentState?.starred ?? false;
    body = (
      <>
        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-4">
          <article className="flex flex-1 flex-col gap-6 rounded-2xl border border-border bg-surface p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 truncate rounded-full bg-primary-soft px-3 py-1 text-xs font-bold text-primary">
                {CARD_STATE_LABELS[currentState?.state ?? CARD_STATES.New]}
                {!deckId && currentDeck ? ` · ${currentDeck.title}` : ""}
              </span>
              <div className="flex shrink-0 items-center gap-1 text-ink-muted">
                <TtsButton supported={supported} onSpeak={() => say(current.front, lang)} />
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleStar}
                  disabled={starBusy}
                  aria-label={starred ? t("별표 해제") : t("별표")}
                  aria-pressed={starred}
                  className={cn(starred ? "text-coin" : "text-ink-muted")}
                >
                  <Star className={cn("size-5", starred && "fill-coin")} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setEditing(current)}
                  aria-label={t("카드 수정")}
                  className="text-ink-muted"
                >
                  <Pencil className="size-5" />
                </Button>
              </div>
            </div>
            <div className="flex flex-1 flex-col justify-center gap-6">
              {/* 단어 바로 아래에는 늘 뜻, 예문은 그 아래 목록으로 */}
              <div className="flex flex-col items-center gap-2 pt-2 text-center">
                <p className="text-3xl font-extrabold tracking-tight break-words whitespace-pre-line text-ink sm:text-4xl">
                  {current.front}
                </p>
                {revealed && (
                  <div className="mt-2 max-w-full rounded-xl border border-primary/15 bg-primary-soft px-5 py-2.5">
                    <p className="text-lg font-extrabold break-words whitespace-pre-line text-primary">{current.back}</p>
                  </div>
                )}
              </div>
              {revealed && <ExampleBlock example={current.example} headword={current.front} />}
              {revealed && current.note && <p className="text-xs break-words text-ink-subtle">{t("메모: {0}", { 0: current.note })}</p>}
            </div>
          </article>
        </div>

        <div className="sticky bottom-0 border-t border-border bg-surface px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4">
          <div className="mx-auto w-full max-w-2xl">
            {!revealed || !previews ? (
              <Button size="lg" className="h-14 w-full text-base" onClick={reveal}>
                {t("정답 보기")}{" "}<span className="hidden text-xs font-medium opacity-80 sm:inline">{t("(스페이스)")}</span>
              </Button>
            ) : (
              <div className="grid grid-cols-4 gap-2">
                {previews.map((preview) => (
                  <button
                    key={preview.grade}
                    type="button"
                    onClick={() => void rate(preview.grade)}
                    disabled={submitting}
                    className={cn(
                      "flex h-16 flex-col items-center justify-center gap-0.5 rounded-2xl text-sm font-extrabold transition-opacity disabled:opacity-50",
                      RATING_TONES[preview.grade],
                    )}
                  >
                    <span>
                      {RATING_LABELS[preview.grade]}
                      <span className="ml-1 hidden text-[11px] font-semibold opacity-70 sm:inline">{preview.grade}</span>
                    </span>
                    <span className="text-xs font-semibold tabular-nums opacity-80">{preview.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <StudyTopBar
        title={title}
        closeHref={closeHref}
        right={
          remaining > 0 && (
            <span className="pr-2 text-xs font-bold text-ink-muted tabular-nums">{t("남은 카드 {0}장", { 0: formatNumber(remaining) })}</span>
          )
        }
      />
      {body}
      <CardEditDialog
        card={editing}
        onOpenChange={(open) => !open && setEditing(null)}
        onSaved={(saved) =>
          setLoaded((prev) => (prev ? { ...prev, cardsById: new Map(prev.cardsById).set(saved.id, saved) } : prev))
        }
      />
    </div>
  );
}

