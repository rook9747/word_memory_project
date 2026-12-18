"use client";

import { cn } from "cn";
import {
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Layers,
  LayoutGrid,
  LoaderCircle,
  Repeat,
  SlidersHorizontal,
  Star,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/page-state";
import { isTypingTarget, StudyMessage, StudyTopBar } from "@/components/study/study-chrome";
import { formatDuration, type SaveState } from "@/components/study/write-result";
import { QuestionCountField, ScopeField } from "@/components/study/write-setup";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { useDeckData } from "@/hooks/use-deck-data";
import { saveLastChapter, useLastChapter } from "@/hooks/use-last-chapter";
import {
  CHAPTER_LABEL,
  STAR_BATCH_SIZE,
  STUDY_MODE_LABELS,
  STUDY_SESSION_MAX_SECONDS,
  TEST_ADVANCE_DELAY_MS,
  TEST_CHOICES,
  TEST_DEFAULT_COUNT,
  type WriteScope,
} from "@/lib/constants";
import { saveTestResult, toggleStar, toUserMessage } from "@/lib/data";
import { formatNumber, languageLabel } from "@/lib/format";
import { withStarred } from "@/lib/fsrs";
import { buildTestQuestions, countCorrect, type TestQuestion } from "@/lib/test-quiz";
import type { CardRow, CardStateRow, Deck, TestResult } from "@/lib/types";
import { listChapters, pickQuestionIds, resolveScope } from "@/lib/write-quiz";
import { t } from "@/lib/i18n";

const TEST_LABEL = STUDY_MODE_LABELS.test;

type Exam = {
  questions: TestQuestion[];
  /** 문제마다 고른 보기 번호 (안 풀었으면 null) */
  answers: (number | null)[];
  /** 지금 보는 문제 */
  index: number;
  /** 시작 시각 (event.timeStamp, performance.now()와 같은 기준) */
  startedAt: number;
  /** 제출 시각 (제출 전이면 null) */
  finishedAt: number | null;
  /** 챕터 범위로 본 시험이면 그 챕터 (결과 화면에 표시) */
  chapter: number | null;
};

type Save = { state: SaveState; result: TestResult | null };

function TestFrame({
  title,
  closeHref,
  right,
  onClose,
  children,
}: {
  title: string;
  closeHref: string;
  right?: React.ReactNode;
  onClose?: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <StudyTopBar title={title} closeHref={closeHref} right={right} onClose={onClose} />
      {children}
    </div>
  );
}

/** /study/test?deck= : 범위·문제 수 고르기 → 객관식 시험 → 결과 */
export function TestSession({ deckId }: { deckId: string }) {
  const { deck, cards, states, setStates, loading, error, notFound, reload } = useDeckData(deckId);

  if (loading) {
    return (
      <TestFrame title={TEST_LABEL} closeHref={`/decks/${deckId}`}>
        <LoadingState />
      </TestFrame>
    );
  }
  if (error) {
    return (
      <TestFrame title={TEST_LABEL} closeHref={`/decks/${deckId}`}>
        <div className="mx-auto w-full max-w-md px-4 py-10">
          <ErrorState onRetry={reload} />
        </div>
      </TestFrame>
    );
  }
  if (notFound || !deck || !cards) {
    return (
      <TestFrame title={TEST_LABEL} closeHref="/decks">
        <StudyMessage
          title={t("덱을 찾을 수 없어요")}
          actions={
            <Link href="/decks" className={buttonVariants()}>
              {t("내 덱으로")}
            </Link>
          }
        />
      </TestFrame>
    );
  }
  return <TestExam deck={deck} cards={cards} states={states} setStates={setStates} />;
}

/** 저장 결과에 따른 안내 (보상을 받았으면 보상 표시) */
function SaveMessage({ save, onRetry }: { save: Save; onRetry: () => void }) {
  if (save.state === "failed") {
    return (
      <div role="status" className="flex items-center gap-2 text-xs font-semibold text-ink-muted">
        {t("기록을 저장하지 못했어요")}
        <Button size="xs" variant="outline" onClick={onRetry}>
          {t("다시 저장")}
        </Button>
      </div>
    );
  }
  const result = save.result;
  if (save.state !== "saved" || !result) {
    return (
      <p role="status" className="flex items-center gap-1.5 text-xs font-semibold text-ink-subtle">
        <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
        {t("기록 저장 중…")}
      </p>
    );
  }
  const minRate = Math.round(result.min_accuracy * 100);
  if (result.coins > 0 || result.xp > 0) {
    return (
      <div role="status" className="flex flex-col items-center gap-2">
        <div className="flex flex-wrap justify-center gap-2">
          <span className="flex items-center gap-1.5 rounded-full bg-coin-soft px-3 py-1.5 text-sm font-extrabold text-coin-ink tabular-nums">
            <CircleDollarSign className="size-4 text-coin" aria-hidden />{t("+{0} 코인", { 0: formatNumber(result.coins) })}
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-xp-soft px-3 py-1.5 text-sm font-extrabold text-xp-ink tabular-nums">
            <Zap className="size-4 fill-xp text-xp" aria-hidden />+{formatNumber(result.xp)} XP
          </span>
        </div>
        <p className="text-xs font-semibold text-ink-muted">{t("정답률 {0}% 이상이라 보상을 받았어요", { 0: minRate })}</p>
      </div>
    );
  }
  const messages: Record<NonNullable<TestResult["skip_reason"]>, string> = {
    few_questions: t("{0}문제 이상 풀면 보상을 받을 수 있어요", { 0: formatNumber(result.min_questions) }),
    low_accuracy: t("정답률 {0}% 이상이면 보상을 받을 수 있어요", { 0: minRate }),
    too_fast: t("너무 빨리 끝나 보상에서 뺐어요"),
    daily_cap: t("오늘 받을 수 있는 시험 보상은 다 받았어요"),
  };
  return (
    <p role="status" className="text-xs font-semibold text-ink-muted">
      {result.skip_reason ? messages[result.skip_reason] : t("기록을 저장했어요")}
    </p>
  );
}

function TestExam({
  deck,
  cards,
  states,
  setStates,
}: {
  deck: Deck;
  cards: CardRow[];
  states: Map<string, CardStateRow>;
  setStates: React.Dispatch<React.SetStateAction<Map<string, CardStateRow>>>;
}) {
  const router = useRouter();
  const { refreshProfile, checkAchievements } = useAuth();
  const [scope, setScope] = useState<WriteScope>("all");
  const [count, setCount] = useState<number | null>(TEST_DEFAULT_COUNT);
  // 핸들러는 ref로 최신 시험을 읽는다 (빠르게 연달아 눌러도 한 번씩 처리)
  const [exam, setExamState] = useState<Exam | null>(null);
  const examRef = useRef<Exam | null>(null);
  const [save, setSave] = useState<Save>({ state: "idle", result: null });
  /** 안 푼 문제가 있어 제출을 확인하는 중이면 제출을 누른 시각 */
  const [pendingSubmitAt, setPendingSubmitAt] = useState<number | null>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  // 목록을 열면 지금 문제 번호에 포커스 (문제가 많아도 지금 위치가 보이게)
  const currentChipRef = useRef<HTMLButtonElement>(null);
  const [starBusy, setStarBusy] = useState(false);
  // 보기를 고른 뒤 다음 문제로 넘어가는 타이머 (도는 동안은 보기 입력을 막는다)
  const timersRef = useRef({ advance: 0 });

  const setExam = useCallback((next: Exam | null) => {
    examRef.current = next;
    setExamState(next);
  }, []);

  const cardsById = useMemo(() => new Map(cards.map((card) => [card.id, card])), [cards]);
  const starredIds = useMemo(
    () => new Set(cards.filter((card) => states.get(card.id)?.starred).map((card) => card.id)),
    [cards, states],
  );
  const chapters = useMemo(() => listChapters(cards), [cards]);
  const lastChapter = useLastChapter(deck.id);
  const { scope: poolScope, chapter: poolChapter } = resolveScope({ scope, chapter: lastChapter }, chapters);
  const poolSize = useMemo(
    () => pickQuestionIds(cards, starredIds, { scope: poolScope, chapter: poolChapter, count: null, order: "deck" }).length,
    [cards, starredIds, poolScope, poolChapter],
  );
  const questionCount = count === null ? poolSize : Math.min(count, poolSize);
  // 보기를 만들려면 덱 전체에 카드가 보기 수만큼 있어야 한다
  const tooFewCards = cards.length < TEST_CHOICES;

  const inProgress = exam !== null && exam.finishedAt === null;
  const dialogOpen = pendingSubmitAt !== null || leaveOpen || listOpen;

  useEffect(() => {
    const timers = timersRef.current;
    return () => window.clearTimeout(timers.advance);
  }, []);

  // 시험 중 새로고침·탭 닫기: 기록이 저장되지 않으므로 브라우저 경고
  useEffect(() => {
    if (!inProgress) return;
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [inProgress]);

  const cancelAdvance = useCallback(() => {
    window.clearTimeout(timersRef.current.advance);
    timersRef.current.advance = 0;
  }, []);

  /** 다른 문제로 옮긴다 (넘어가기 타이머는 취소) */
  const goTo = useCallback(
    (index: number) => {
      cancelAdvance();
      const current = examRef.current;
      if (!current || current.finishedAt !== null || index < 0 || index >= current.questions.length) return;
      setExam({ ...current, index });
    },
    [cancelAdvance, setExam],
  );

  /** 보기 고르기: 마지막 문제가 아니면 고른 표시를 잠깐 보여 준 뒤 다음 문제로 */
  const choose = useCallback(
    (choice: number) => {
      const current = examRef.current;
      if (!current || current.finishedAt !== null || timersRef.current.advance !== 0) return;
      if (choice < 0 || choice >= current.questions[current.index].choices.length) return;
      const answers = [...current.answers];
      answers[current.index] = choice;
      const answered: Exam = { ...current, answers };
      setExam(answered);
      if (current.index >= current.questions.length - 1) return;
      timersRef.current.advance = window.setTimeout(() => {
        timersRef.current.advance = 0;
        if (examRef.current === answered) setExam({ ...answered, index: answered.index + 1 });
      }, TEST_ADVANCE_DELAY_MS);
    },
    [setExam],
  );

  // 숫자 키 1~4로 보기 고르기, ←·→로 이전·다음 문제
  useEffect(() => {
    if (!inProgress || dialogOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || isTypingTarget(event.target)) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        const current = examRef.current;
        if (!current) return;
        event.preventDefault();
        goTo(current.index + (event.key === "ArrowLeft" ? -1 : 1));
        return;
      }
      if (event.repeat) return;
      const choice = Number(event.key) - 1;
      if (!Number.isInteger(choice) || choice < 0 || choice >= TEST_CHOICES) return;
      event.preventDefault();
      choose(choice);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [inProgress, dialogOpen, choose, goTo]);

  /** 카드 id 순서대로 문제를 만들어 시작한다. at: 누른 시각 (event.timeStamp) */
  function begin(ids: string[], chapter: number | null, at: number) {
    const questionCards = ids.flatMap((id) => cardsById.get(id) ?? []);
    if (questionCards.length === 0 || tooFewCards) return;
    cancelAdvance();
    setSave({ state: "idle", result: null });
    setExam({
      questions: buildTestQuestions(questionCards, cards),
      answers: questionCards.map(() => null),
      index: 0,
      startedAt: at,
      finishedAt: null,
      chapter,
    });
    window.scrollTo({ top: 0 });
  }

  /** 고른 범위에서 문제를 새로 뽑아 시작 (챕터 범위면 그 챕터를 이 덱의 마지막 챕터로 기억) */
  function start(at: number) {
    if (poolScope === "chapter" && poolChapter !== null) saveLastChapter(deck.id, poolChapter);
    const ids = pickQuestionIds(cards, starredIds, { scope: poolScope, chapter: poolChapter, count, order: "shuffle" });
    begin(ids, poolScope === "chapter" ? poolChapter : null, at);
  }

  /** 틀린 문제(안 푼 문제 포함)만 다시 */
  function retryWrong(at: number) {
    const done = examRef.current;
    if (!done) return;
    const ids = done.questions
      .filter((question, index) => done.answers[index] !== question.answerIndex)
      .map((question) => question.cardId);
    begin(ids, done.chapter, at);
  }

  /** 틀린 문제(안 푼 문제 포함) 카드에 별표 (이미 별표한 카드는 건너뛴다) */
  async function starWrong(ids: readonly string[]) {
    const targets = ids.filter((id) => !states.get(id)?.starred);
    if (targets.length === 0 || starBusy) return;
    setStarBusy(true);
    const done: [string, boolean][] = [];
    let failed = 0;
    for (let i = 0; i < targets.length; i += STAR_BATCH_SIZE) {
      const chunk = targets.slice(i, i + STAR_BATCH_SIZE);
      const settled = await Promise.allSettled(chunk.map((id) => toggleStar(id)));
      settled.forEach((result, k) => {
        if (result.status === "fulfilled") done.push([chunk[k], result.value]);
        else failed += 1;
      });
    }
    setStates((prev) => done.reduce((map, [id, starred]) => withStarred(map, id, starred), prev));
    setStarBusy(false);
    if (failed > 0) toast.error(t("{0}개는 별표하지 못했어요. 잠시 후 다시 시도해 주세요.", { 0: formatNumber(failed) }));
    else toast.success(t("틀린 단어 {0}개에 별표했어요.", { 0: formatNumber(done.length) }));
  }

  async function persist(done: Exam) {
    if (done.finishedAt === null) return;
    setSave({ state: "saving", result: null });
    try {
      const result = await saveTestResult({
        deckId: deck.id,
        correct: countCorrect(done.questions, done.answers),
        total: done.questions.length,
        durationS: Math.min((done.finishedAt - done.startedAt) / 1000, STUDY_SESSION_MAX_SECONDS),
      });
      // 헤더의 코인·XP를 최신으로
      if (result.coins > 0 || result.xp > 0) void refreshProfile();
      else checkAchievements();
      if (examRef.current === done) setSave({ state: "saved", result });
    } catch (err) {
      if (examRef.current === done) setSave({ state: "failed", result: null });
      toast.error(toUserMessage(err, t("기록을 저장하지 못했어요.")));
    }
  }

  /** 채점하고 저장한다. at: 제출을 누른 시각 (event.timeStamp) */
  function finish(at: number) {
    const current = examRef.current;
    if (!current || current.finishedAt !== null) return;
    cancelAdvance();
    const done: Exam = { ...current, finishedAt: Math.max(at, current.startedAt) };
    setExam(done);
    window.scrollTo({ top: 0 });
    void persist(done);
  }

  /** 제출: 안 푼 문제가 있으면 먼저 확인한다 */
  function submit(at: number) {
    const current = examRef.current;
    if (!current || current.finishedAt !== null) return;
    if (current.answers.some((answer) => answer === null)) setPendingSubmitAt(at);
    else finish(at);
  }

  const title = `${TEST_LABEL} · ${deck.title}`;
  const closeHref = `/decks/${deck.id}`;
  const language = languageLabel(deck.lang_front);

  if (!exam) {
    return (
      <TestFrame title={title} closeHref={closeHref}>
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-6 sm:gap-6 sm:px-6 sm:py-10">
          <section className="flex flex-col gap-6 rounded-2xl border border-border bg-surface p-5 sm:p-8">
            <div className="flex flex-col items-start gap-3">
              <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-bold text-primary">
                {t("객관식 {0}지선다", { 0: TEST_CHOICES })}
              </span>
              <p className="text-sm text-pretty text-ink-muted">
                {t("뜻을 보고 단어를, 단어를 보고 뜻을 골라요. 다 풀고 제출하면 한꺼번에 채점해요.")}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-xs font-bold text-ink">{t("범위")}</p>
              <ScopeField
                idPrefix="test-setup"
                scope={scope}
                onScopeChange={setScope}
                chapters={chapters}
                chapter={lastChapter}
                onChapterChange={(chapter) => saveLastChapter(deck.id, chapter)}
              />
              <p className="text-xs text-ink-muted">{t("카드 {0}장", { 0: formatNumber(poolSize) })}</p>
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-xs font-bold text-ink">{t("문제 수")}</p>
              <QuestionCountField id="test-setup-count" count={count} onChange={setCount} />
            </div>
          </section>

          {tooFewCards ? (
            <EmptyState
              icon={Layers}
              title={t("카드가 모자라요")}
              description={t("보기 {0}개를 만들려면 덱에 카드가 {1}장 이상 있어야 해요.", { 0: TEST_CHOICES, 1: TEST_CHOICES })}
              action={
                <Link href={`/decks/${deck.id}/edit`} className={buttonVariants()}>
                  {t("단어 넣기")}
                </Link>
              }
            />
          ) : poolSize === 0 ? (
            <EmptyState
              icon={Layers}
              title={t("범위에 카드가 없어요")}
              description={t("다른 범위를 골라 주세요.")}
              action={
                <Button variant="secondary" onClick={() => setScope("all")}>
                  {t("전체로 바꾸기")}
                </Button>
              }
            />
          ) : (
            <Button
              size="lg"
              className="h-12 w-full rounded-xl text-sm font-extrabold"
              onClick={(event) => start(event.timeStamp)}
            >
              {t("{0}문제 시작", { 0: formatNumber(questionCount) })}
            </Button>
          )}
        </div>
      </TestFrame>
    );
  }

  if (exam.finishedAt === null) {
    const question = exam.questions[exam.index];
    const total = exam.questions.length;
    const answeredCount = exam.answers.filter((answer) => answer !== null).length;
    const selected = exam.answers[exam.index];
    const last = exam.index === total - 1;
    const wordToMeaning = question.direction === "word_to_meaning";
    const heading = wordToMeaning ? t("다음 {0} 단어의 알맞은 뜻은?", { 0: language }) : t("다음 뜻의 알맞은 {0} 단어는?", { 0: language });
    return (
      <TestFrame
        title={title}
        closeHref={closeHref}
        onClose={() => setLeaveOpen(true)}
        right={
          <span className="shrink-0 pr-2 text-sm font-extrabold text-ink-muted tabular-nums">
            {formatNumber(exam.index + 1)} / {formatNumber(total)}
          </span>
        }
      >
        <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-6 sm:gap-6 sm:px-6 sm:py-10">
          <div
            role="progressbar"
            aria-label={t("푼 문제")}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={answeredCount}
            aria-valuetext={t("{0}문제 중 {1}문제 풂", { 0: total, 1: answeredCount })}
            className="h-2 overflow-hidden rounded-full bg-surface-subtle"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width]"
              style={{ width: `${(answeredCount / total) * 100}%` }}
            />
          </div>

          <section
            aria-labelledby="test-question"
            className="flex flex-col gap-5 rounded-2xl border border-border bg-surface p-5 sm:p-8"
          >
            <h2 id="test-question" className="text-base font-extrabold text-pretty text-ink">
              {exam.index + 1}. {heading}
            </h2>
            <p
              className={cn(
                "rounded-xl bg-canvas px-4 py-6 text-center break-words whitespace-pre-line text-ink",
                wordToMeaning ? "text-2xl font-extrabold" : "text-lg font-bold",
              )}
            >
              {question.prompt}
            </p>
            <ol className="flex flex-col gap-2" aria-label={t("보기")}>
              {question.choices.map((choice, index) => {
                const picked = selected === index;
                return (
                  <li key={index}>
                    <button
                      type="button"
                      aria-pressed={picked}
                      onClick={() => choose(index)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3 text-left text-sm text-ink transition-colors hover:bg-surface-subtle",
                        wordToMeaning ? "font-medium" : "font-bold",
                        picked && "border-primary bg-primary-soft text-primary hover:bg-primary-soft",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-extrabold tabular-nums",
                          picked ? "border-primary bg-primary text-primary-foreground" : "border-border text-ink-muted",
                        )}
                      >
                        {index + 1}
                      </span>
                      <span className="min-w-0 flex-1 break-words whitespace-pre-line">{choice}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>

          <div className="flex gap-2">
            <Button
              variant="outline"
              size="lg"
              onClick={() => goTo(exam.index - 1)}
              disabled={exam.index === 0}
              data-icon="inline-start"
            >
              <ChevronLeft />
              {t("이전")}
            </Button>
            <Button variant="outline" size="lg" onClick={() => setListOpen(true)} data-icon="inline-start">
              <LayoutGrid />
              {t("목록")}
            </Button>
            {last ? (
              <Button size="lg" className="flex-1" onClick={(event) => submit(event.timeStamp)}>
                {t("제출하기")}
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="lg"
                className="flex-1"
                onClick={() => goTo(exam.index + 1)}
                data-icon="inline-end"
              >
                {t("다음")}
                <ChevronRight />
              </Button>
            )}
          </div>
        </main>

        <Dialog open={listOpen} onOpenChange={setListOpen}>
          <DialogContent initialFocus={currentChipRef}>
            <DialogHeader>
              <DialogTitle>{t("문제 목록")}</DialogTitle>
              <DialogDescription>
                {t("푼 문제 {0} / {1} · 안 푼 문제 {2}개", { 0: formatNumber(answeredCount), 1: formatNumber(total), 2: formatNumber(total - answeredCount) })}
              </DialogDescription>
            </DialogHeader>
            <ol aria-label={t("문제 번호")} className="grid max-h-[60vh] grid-cols-5 gap-2 overflow-y-auto p-1 sm:grid-cols-8">
              {exam.answers.map((answer, index) => (
                <li key={index}>
                  <button
                    ref={index === exam.index ? currentChipRef : undefined}
                    type="button"
                    onClick={() => {
                      goTo(index);
                      setListOpen(false);
                    }}
                    aria-current={index === exam.index ? "step" : undefined}
                    aria-label={t("{0}번 문제, {1}", { 0: index + 1, 1: answer === null ? t("안 풂") : t("풂") })}
                    className={cn(
                      "flex h-10 w-full items-center justify-center rounded-lg border text-sm font-bold tabular-nums transition-colors",
                      answer === null
                        ? "border-border bg-surface text-ink-muted hover:bg-surface-subtle"
                        : "border-primary/30 bg-primary-soft text-primary",
                      index === exam.index && "ring-2 ring-primary",
                    )}
                  >
                    {index + 1}
                  </button>
                </li>
              ))}
            </ol>
            <div aria-hidden className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded border border-primary/30 bg-primary-soft" />{t("푼 문제")}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded border border-border bg-surface" />{t("안 푼 문제")}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded ring-2 ring-primary" />{t("지금 문제")}
              </span>
            </div>
          </DialogContent>
        </Dialog>

        <ConfirmDialog
          open={pendingSubmitAt !== null}
          onOpenChange={(open) => {
            if (!open) setPendingSubmitAt(null);
          }}
          title={t("제출할까요?")}
          description={t("안 푼 문제가 {0}개 있어요. 안 푼 문제는 틀린 것으로 채점해요.", { 0: formatNumber(total - answeredCount) })}
          confirmLabel={t("제출하기")}
          confirmVariant="default"
          onConfirm={async () => {
            if (pendingSubmitAt !== null) finish(pendingSubmitAt);
          }}
        />
        <ConfirmDialog
          open={leaveOpen}
          onOpenChange={setLeaveOpen}
          title={t("시험을 그만둘까요?")}
          description={t("지금 나가면 이번 시험 기록은 저장되지 않아요.")}
          confirmLabel={t("나가기")}
          onConfirm={async () => router.push(closeHref)}
        />
      </TestFrame>
    );
  }

  const finished = exam;
  const total = finished.questions.length;
  const correct = countCorrect(finished.questions, finished.answers);
  const unanswered = finished.answers.filter((answer) => answer === null).length;
  const rate = Math.round((correct / total) * 100);
  const wrongIndexes = finished.questions.flatMap((question, index) =>
    finished.answers[index] === question.answerIndex ? [] : [index],
  );
  const wrongIds = wrongIndexes.map((index) => finished.questions[index].cardId);
  const unstarredWrongCount = wrongIds.filter((id) => !states.get(id)?.starred).length;
  const saving = save.state === "saving";
  const stats = [
    { label: t("맞힘"), value: `${formatNumber(correct)} / ${formatNumber(total)}` },
    { label: t("시간"), value: formatDuration((exam.finishedAt - finished.startedAt) / 1000) },
    { label: t("안 푼 문제"), value: t("{0}개", { 0: formatNumber(unanswered) }) },
  ];
  return (
    <TestFrame title={title} closeHref={closeHref}>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-6 sm:gap-6 sm:px-6 sm:py-10">
        <section className="flex flex-col items-center gap-5 rounded-2xl border border-border bg-surface p-6 text-center sm:p-8">
          <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-bold text-primary">
            {t("{0} 결과", { 0: TEST_LABEL })}{finished.chapter !== null && ` · ${CHAPTER_LABEL} ${finished.chapter}`}
          </span>
          <div>
            <p className="text-5xl font-extrabold text-ink tabular-nums">{rate}%</p>
            <p className="mt-1 text-sm font-bold text-ink-muted">{t("정답률")}</p>
          </div>
          <dl className="grid w-full grid-cols-3 gap-2">
            {stats.map((stat) => (
              <div key={stat.label} className="rounded-xl bg-canvas px-2 py-3">
                <dt className="text-[11px] font-bold text-ink-subtle">{stat.label}</dt>
                <dd className="mt-0.5 text-sm font-extrabold text-ink tabular-nums">{stat.value}</dd>
              </div>
            ))}
          </dl>
          <SaveMessage save={save} onRetry={() => void persist(finished)} />
        </section>

        {wrongIndexes.length > 0 && (
          <section className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5 sm:p-6">
            <h2 className="text-sm font-extrabold text-ink">{t("틀린 문제 {0}", { 0: formatNumber(wrongIndexes.length) })}</h2>
            <div className="hidden grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)] gap-3 border-b border-border pb-2 text-[11px] font-bold text-ink-subtle sm:grid">
              <span>{t("문제")}</span>
              <span>{t("내 답")}</span>
              <span>{t("정답")}</span>
            </div>
            <ul className="divide-y divide-border">
              {wrongIndexes.map((index) => {
                const question = finished.questions[index];
                const answer = finished.answers[index];
                return (
                  <li
                    key={question.cardId}
                    className="grid grid-cols-2 gap-x-3 gap-y-1 py-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)]"
                  >
                    <div className="col-span-2 min-w-0 sm:col-span-1">
                      <p className="text-[11px] font-bold text-ink-subtle sm:hidden">{t("문제")}</p>
                      <p className="text-sm font-bold break-words whitespace-pre-line text-ink">
                        {index + 1}. {question.prompt}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-ink-subtle sm:hidden">{t("내 답")}</p>
                      <p
                        className={cn(
                          "text-sm font-bold break-words whitespace-pre-line",
                          answer === null ? "text-ink-subtle" : "text-error-ink",
                        )}
                      >
                        {answer === null ? t("안 풂") : question.choices[answer]}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-ink-subtle sm:hidden">{t("정답")}</p>
                      <p className="text-sm font-extrabold break-words whitespace-pre-line text-primary">
                        {question.choices[question.answerIndex]}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <div className="grid grid-cols-2 gap-2">
          <Button
            size="lg"
            onClick={(event) => retryWrong(event.timeStamp)}
            disabled={wrongIds.length === 0 || saving}
            data-icon="inline-start"
          >
            <Repeat />
            {t("틀린 것만 다시")}
          </Button>
          <Button size="lg" variant="secondary" onClick={() => setExam(null)} disabled={saving} data-icon="inline-start">
            <SlidersHorizontal />
            {t("다시 설정하기")}
          </Button>
          <Button
            size="lg"
            variant="outline"
            onClick={() => void starWrong(wrongIds)}
            disabled={unstarredWrongCount === 0 || starBusy}
            data-icon="inline-start"
          >
            <Star />
            {starBusy ? t("별표하는 중…") : wrongIds.length > 0 && unstarredWrongCount === 0 ? t("별표 완료") : t("틀린 단어 별표")}
          </Button>
          <Link href={closeHref} className={buttonVariants({ variant: "outline", size: "lg" })}>
            {t("덱으로")}
          </Link>
        </div>
      </div>
    </TestFrame>
  );
}
