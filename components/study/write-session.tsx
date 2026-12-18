"use client";

import { cn } from "cn";
import {
  CircleCheck,
  CircleX,
  Eye,
  EyeOff,
  Keyboard,
  Lightbulb,
  type LucideIcon,
  Quote,
  RotateCcw,
  SlidersHorizontal,
  Snail,
  Star,
  Volume2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { ErrorState, LoadingState } from "@/components/common/page-state";
import { StudyMessage, StudyTopBar } from "@/components/study/study-chrome";
import { type SaveState, WriteResult } from "@/components/study/write-result";
import { type SpellStatus, WRITE_PROMPTS, WriteSettingsFields, WriteSetup } from "@/components/study/write-setup";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/AuthContext";
import { useLibrary } from "@/contexts/LibraryContext";
import { useDeckData } from "@/hooks/use-deck-data";
import { useTts } from "@/hooks/use-tts";
import { saveLastChapter, useLastChapter } from "@/hooks/use-last-chapter";
import { saveWriteSettings, useWriteSettings } from "@/hooks/use-write-settings";
import {
  SPELL_SLOW_RATE,
  STAR_BATCH_SIZE,
  STUDY_SESSION_MAX_SECONDS,
  TTS_START_TIMEOUT_MS,
  WRITE_ACTION_LOCK_MS,
  WRITE_MODE_LABELS,
  WRITE_MODES,
  type WriteMode,
} from "@/lib/constants";
import { loadLastStudiedDeckId, saveStudySession, toggleStar, toUserMessage } from "@/lib/data";
import { formatNumber } from "@/lib/format";
import { withStarred } from "@/lib/fsrs";
import { ttsLang } from "@/lib/tts";
import type { CardRow, CardStateRow, Deck } from "@/lib/types";
import {
  afterQuestion,
  buildAnswerIndex,
  type DiffPart,
  diffAnswer,
  gradeAnswer,
  hintLength,
  initialQueue,
  isAcceptedAnswer,
  letterHint,
  listChapters,
  maskedExample,
  pickQuestionIds,
  primaryAnswer,
  type QueueEntry,
  resolveScope,
} from "@/lib/write-quiz";
import { t } from "@/lib/i18n";

type Feedback =
  | { kind: "correct" }
  | { kind: "wrong"; given: string; answer: string; almost: boolean; gaveUp: boolean };

/** 오답으로 치지 않고 다시 입력받는 안내 */
type Notice = { kind: "wrong_ime" } | { kind: "other_word"; given: string; firstLetter: string };

type QuestionState = {
  /** 앞 글자 힌트로 공개한 글자 수 */
  hints: number;
  exampleOpen: boolean;
  meaningOpen: boolean;
  notice: Notice | null;
  feedback: Feedback | null;
  /** 따라 쓰기 입력이 정답과 다름 */
  followError: boolean;
};

const FRESH_QUESTION: QuestionState = {
  hints: 0,
  exampleOpen: false,
  meaningOpen: false,
  notice: null,
  feedback: null,
  followError: false,
};

/** 카드마다 첫 시도 결과 (점수는 이것만 센다) */
type FirstResult = { cardId: string; correct: boolean; given: string; gaveUp: boolean; hintUsed: boolean };

type Round = {
  queue: QueueEntry[];
  index: number;
  results: FirstResult[];
  startedAt: number;
  finishedAt: number | null;
  question: QuestionState;
  /** 챕터 범위로 푼 라운드면 그 챕터 (결과 화면에 표시) */
  chapter: number | null;
};

/** 버튼을 눌러도 입력창 포커스를 지킨다 (모바일 키보드가 내려가지 않게) */
function keepFocus(event: React.MouseEvent) {
  event.preventDefault();
}

// 화면 키보드가 올라오면 보이는 영역(visual viewport)에 맞춰 입력창이 가리지 않게 한다
type ViewportBox = { top: number; height: number };
let viewportBox: ViewportBox | null = null;

function readViewport(): ViewportBox | null {
  const viewport = window.visualViewport;
  if (!viewport) return null;
  if (!viewportBox || viewportBox.top !== viewport.offsetTop || viewportBox.height !== viewport.height) {
    viewportBox = { top: viewport.offsetTop, height: viewport.height };
  }
  return viewportBox;
}

function subscribeViewport(listener: () => void) {
  const viewport = window.visualViewport;
  if (!viewport) return () => {};
  viewport.addEventListener("resize", listener);
  viewport.addEventListener("scroll", listener);
  return () => {
    viewport.removeEventListener("resize", listener);
    viewport.removeEventListener("scroll", listener);
  };
}

function WriteFrame({ mode, children }: { mode: WriteMode; children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <StudyTopBar title={WRITE_MODE_LABELS[mode]} closeHref="/decks" />
      {children}
    </div>
  );
}

// 시각은 버튼·키 입력 처리 안에서만 읽는다 (React 컴파일러가 렌더 중 호출로 오해하지 않게 함수로 뺌)
const clockMs = () => performance.now();
const wallMs = () => Date.now();

/** /study/write · /study/spell. ?deck= 가 없으면 마지막 학습 덱(홈 '이어하기'와 같은 기준), 그것도 없으면 첫 덱 */
export function WriteSession({ mode, deckId }: { mode: WriteMode; deckId: string | null }) {
  const { decks, loading, error, reload } = useLibrary();
  const [lastDeckId, setLastDeckId] = useState<string | null | undefined>(undefined);

  // 들어온 유형을 기억한다 (사이드바가 이 유형으로 연다)
  useEffect(() => {
    saveWriteSettings({ mode });
  }, [mode]);

  useEffect(() => {
    if (deckId) return;
    let alive = true;
    loadLastStudiedDeckId({ withSessions: true })
      .then((id) => {
        if (alive) setLastDeckId(id);
      })
      .catch(() => {
        if (alive) setLastDeckId(null);
      });
    return () => {
      alive = false;
    };
  }, [deckId]);

  if (deckId) return <WriteDeck key={deckId} mode={mode} deckId={deckId} />;
  if (error) {
    return (
      <WriteFrame mode={mode}>
        <div className="mx-auto w-full max-w-md px-4 py-10">
          <ErrorState onRetry={reload} />
        </div>
      </WriteFrame>
    );
  }
  if (loading || lastDeckId === undefined) {
    return (
      <WriteFrame mode={mode}>
        <LoadingState />
      </WriteFrame>
    );
  }
  const resolved = decks.find((deck) => deck.id === lastDeckId)?.id ?? decks[0]?.id ?? null;
  if (!resolved) {
    return (
      <WriteFrame mode={mode}>
        <StudyMessage
          title={t("덱이 없어요")}
          description={t("덱을 만들거나 가져온 뒤 시작할 수 있어요.")}
          actions={
            <Link href="/decks" className={buttonVariants()}>
              {t("내 덱으로")}
            </Link>
          }
        />
      </WriteFrame>
    );
  }
  return <WriteDeck key={resolved} mode={mode} deckId={resolved} />;
}

function WriteDeck({ mode, deckId }: { mode: WriteMode; deckId: string }) {
  const { deck, cards, states, setStates, loading, error, notFound, reload } = useDeckData(deckId);

  if (loading) {
    return (
      <WriteFrame mode={mode}>
        <LoadingState />
      </WriteFrame>
    );
  }
  if (error) {
    return (
      <WriteFrame mode={mode}>
        <div className="mx-auto w-full max-w-md px-4 py-10">
          <ErrorState onRetry={reload} />
        </div>
      </WriteFrame>
    );
  }
  if (notFound || !deck || !cards) {
    return (
      <WriteFrame mode={mode}>
        <StudyMessage
          title={t("덱을 찾을 수 없어요")}
          actions={
            <Link href="/decks" className={buttonVariants()}>
              {t("내 덱으로")}
            </Link>
          }
        />
      </WriteFrame>
    );
  }
  return <WriteQuiz mode={mode} deck={deck} cards={cards} states={states} setStates={setStates} />;
}

/** 상단: 나가기 · 덱 이름 · 현재/전체 · 맞힌 수 · 유형 탭 · 별표 · 설정 · 진행 바 */
function WriteHeader({
  title,
  mode,
  spellAvailable,
  onModeChange,
  onClose,
  progress,
  star,
  onSettings,
}: {
  title: string;
  mode: WriteMode;
  spellAvailable: boolean;
  onModeChange: (mode: WriteMode) => void;
  onClose: () => void;
  progress?: { position: number; total: number; correct: number; done: number };
  star?: { starred: boolean; busy: boolean; onToggle: () => void };
  onSettings?: () => void;
}) {
  return (
    <header className="sticky top-0 z-10 shrink-0 border-b border-border bg-surface">
      <div className="mx-auto flex h-14 w-full max-w-4xl items-center gap-2 px-2 sm:h-16 sm:gap-4 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-3">
          <Button variant="ghost" size="icon" className="shrink-0 rounded-full text-ink-muted" aria-label={t("학습 나가기")} onClick={onClose}>
            <X className="size-5" />
          </Button>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-ink-subtle">{title}</p>
            {progress ? (
              <div className="mt-0.5 flex items-center gap-2">
                <span className="font-mono text-xs font-bold whitespace-nowrap text-ink tabular-nums">
                  {formatNumber(progress.position)} / {formatNumber(progress.total)}
                </span>
                <Badge className="bg-success-soft font-bold text-success-ink tabular-nums">{t("맞힘 {0}", { 0: formatNumber(progress.correct) })}</Badge>
              </div>
            ) : (
              <p className="truncate text-sm font-extrabold text-ink">{t("쓰기 · 받아쓰기")}</p>
            )}
          </div>
        </div>

        <Tabs value={mode} onValueChange={(value) => onModeChange(value as WriteMode)} className="shrink-0">
          <TabsList
            aria-label={t("학습 유형")}
            className="h-auto rounded-full border border-border bg-surface-subtle p-1 group-data-horizontal/tabs:h-auto"
          >
            {WRITE_MODES.map((item) => (
              <TabsTrigger
                key={item}
                value={item}
                disabled={item === "spell" && !spellAvailable}
                className="rounded-full px-2.5 py-1.5 text-xs font-bold text-ink-muted data-active:font-extrabold data-active:text-primary sm:px-4"
              >
                {WRITE_MODE_LABELS[item]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {/* 좁은 화면에서는 왼쪽(덱 이름·진행)에 자리를 더 준다 */}
        <div className="flex shrink-0 items-center justify-end gap-0.5 sm:flex-1 sm:gap-1">
          {star && (
            <Button
              variant="ghost"
              size="icon"
              className={cn("rounded-full", star.starred ? "text-coin" : "text-ink-muted")}
              aria-label={star.starred ? t("별표 해제") : t("별표")}
              aria-pressed={star.starred}
              disabled={star.busy}
              onMouseDown={keepFocus}
              onClick={star.onToggle}
            >
              <Star className={cn("size-5", star.starred && "fill-coin")} />
            </Button>
          )}
          {onSettings && (
            <Button
              variant="ghost"
              size="sm"
              className="rounded-full text-xs font-bold text-ink-muted"
              aria-label={t("설정")}
              onClick={onSettings}
              data-icon="inline-start"
            >
              <SlidersHorizontal />
              <span className="hidden sm:inline">{t("설정")}</span>
            </Button>
          )}
        </div>
      </div>
      {progress && (
        <div
          className="h-1 w-full bg-surface-subtle"
          role="progressbar"
          aria-label={t("진행")}
          aria-valuemin={0}
          aria-valuemax={progress.total}
          aria-valuenow={progress.done}
        >
          <div className="h-full bg-primary transition-[width]" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
        </div>
      )}
    </header>
  );
}

function HintButton({ icon: Icon, children, ...props }: React.ComponentProps<typeof Button> & { icon: LucideIcon }) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="rounded-full bg-canvas text-xs font-bold text-ink"
      onMouseDown={keepFocus}
      data-icon="inline-start"
      {...props}
    >
      <Icon className="text-primary" />
      {children}
    </Button>
  );
}

function LetterHintBox({ answer, revealed }: { answer: string; revealed: number }) {
  const hint = letterHint(answer, revealed);
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-primary/15 bg-primary-soft/60 px-4 py-2.5">
      <span className="shrink-0 text-xs font-bold text-primary">{t("글자 힌트 ({0}글자 공개)", { 0: formatNumber(revealed) })}</span>
      <span className="flex flex-wrap justify-end gap-x-1 font-mono text-base font-bold text-ink">
        {[...hint].map((ch, i) => (
          <span key={`${i}-${ch}`} className={ch === " " ? "w-2" : undefined}>
            {ch}
          </span>
        ))}
      </span>
    </div>
  );
}

function ExampleHintBox({ sentence }: { sentence: string }) {
  const parts = sentence.split("____");
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-border bg-canvas px-4 py-3">
      <span className="text-[11px] font-bold text-ink-subtle">{t("예문 힌트")}</span>
      <p className="text-sm font-semibold break-words text-ink">
        {parts.map((part, i) => (
          <span key={`${i}-${part}`}>
            {i > 0 && <span className="font-mono font-bold text-primary">____</span>}
            {part}
          </span>
        ))}
      </p>
    </div>
  );
}

const DIFF_TONES: Record<DiffPart["kind"], string> = {
  same: "text-success-ink",
  wrong: "rounded bg-error-soft px-0.5 text-error-ink",
  missing: "rounded bg-coin-soft px-0.5 text-coin-ink",
  extra: "text-ink-subtle line-through",
};
const DIFF_LABELS = { wrong: t("틀림"), missing: t("빠짐"), extra: t("남음") } as const;

/** 내 답 글자 비교: 틀림 · 빠짐(정답에만 있는 글자) · 남음(내 답에만 있는 글자) */
function DiffText({ parts }: { parts: DiffPart[] }) {
  const kinds = (["wrong", "missing", "extra"] as const).filter((kind) => parts.some((part) => part.kind === kind));
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className="font-mono text-base font-bold tracking-wide break-all">
        {parts.map((part, i) => (
          <span key={`${i}-${part.kind}-${part.char}`} className={DIFF_TONES[part.kind]}>
            {part.char === " " ? " " : part.char}
          </span>
        ))}
      </p>
      {kinds.length > 0 && (
        <p className="flex flex-wrap gap-x-2.5 text-[11px] font-semibold text-ink-subtle">
          {kinds.map((kind) => (
            <span key={kind} className="flex items-center gap-1">
              <span className={cn("font-mono", DIFF_TONES[kind])}>a</span>
              {DIFF_LABELS[kind]}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

function WriteQuiz({
  mode,
  deck,
  cards,
  states,
  setStates,
}: {
  mode: WriteMode;
  deck: Deck;
  cards: CardRow[];
  states: Map<string, CardStateRow>;
  setStates: React.Dispatch<React.SetStateAction<Map<string, CardStateRow>>>;
}) {
  const router = useRouter();
  const { profile, checkAchievements } = useAuth();
  const { decks } = useLibrary();
  const settings = useWriteSettings();
  const { supported, voicesReady, voiceFor, say } = useTts();
  const viewport = useSyncExternalStore(subscribeViewport, readViewport, () => null);

  // 핸들러는 ref로 최신 상태를 읽는다 (빠른 연속 입력에도 한 번만 처리)
  const [round, setRoundState] = useState<Round | null>(null);
  const roundRef = useRef<Round | null>(null);
  const [value, setValueState] = useState("");
  const valueRef = useRef("");
  const lockUntilRef = useRef(0);
  const ttsRef = useRef({ token: 0, timer: 0 });
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [starBusy, setStarBusy] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [leave, setLeave] = useState<{ href: string; replace: boolean } | null>(null);

  const setRound = useCallback((next: Round | null) => {
    roundRef.current = next;
    setRoundState(next);
  }, []);
  const setValue = useCallback((next: string) => {
    valueRef.current = next;
    setValueState(next);
  }, []);

  const cardsById = useMemo(() => new Map(cards.map((card) => [card.id, card])), [cards]);
  const answerIndex = useMemo(() => buildAnswerIndex(cards), [cards]);
  const starredIds = useMemo(
    () => new Set(cards.filter((card) => states.get(card.id)?.starred).map((card) => card.id)),
    [cards, states],
  );
  const deckOptions = useMemo(() => decks.map((item) => ({ value: item.id, label: item.title })), [decks]);
  const chapters = useMemo(() => listChapters(cards), [cards]);
  const lastChapter = useLastChapter(deck.id);
  const scope = resolveScope({ scope: settings.scope, chapter: lastChapter }, chapters);
  const changeChapter = (chapter: number) => saveLastChapter(deck.id, chapter);

  const playing = round !== null && round.finishedAt === null;
  const entry = playing ? round.queue[round.index] : null;
  const card = entry ? (cardsById.get(entry.cardId) ?? null) : null;
  const example = useMemo(
    () => (card && mode === "write" ? maskedExample(card.example, card.front) : null),
    [card, mode],
  );

  const voice = voiceFor(deck.lang_front);
  const spellStatus: SpellStatus = !voicesReady ? "checking" : !supported ? "unsupported" : voice ? "ready" : "no_voice";
  const spellAvailable = spellStatus === "ready" || spellStatus === "checking";
  const voiceLabel = `${(voice?.lang ?? ttsLang(deck.lang_front)).replace("_", "-").toUpperCase()} · ${
    voice && profile?.tts_voice === voice.voiceURI ? voice.name : t("기본 음성")
  }`;

  /** 단어 발음. 정해진 시간 안에 시작하지 않거나 실패하면 재생 버튼을 강조한다 */
  const playWord = useCallback(
    (front: string, rate?: number) => {
      const tts = ttsRef.current;
      window.clearTimeout(tts.timer);
      tts.token += 1;
      const token = tts.token;
      let started = false;
      const timer = window.setTimeout(() => {
        if (!started && token === tts.token) setAudioBlocked(true);
      }, TTS_START_TIMEOUT_MS);
      tts.timer = timer;
      say(primaryAnswer(front), deck.lang_front, {
        rate,
        onStart: () => {
          started = true;
          window.clearTimeout(timer);
          if (token === tts.token) setAudioBlocked(false);
        },
        onError: () => {
          window.clearTimeout(timer);
          if (token === tts.token) setAudioBlocked(true);
        },
      });
    },
    [say, deck.lang_front],
  );

  const replay = useCallback(
    (rate?: number) => {
      const current = roundRef.current;
      if (!current || current.finishedAt !== null) return;
      const target = cardsById.get(current.queue[current.index].cardId);
      if (target) playWord(target.front, rate);
    },
    [cardsById, playWord],
  );

  useEffect(() => {
    const tts = ttsRef.current;
    return () => window.clearTimeout(tts.timer);
  }, []);

  // 다시 듣기: Alt+R (글자 단축키·한/영 전환 키와 겹치지 않게)
  useEffect(() => {
    if (!playing || mode !== "spell") return;
    function onKeyDown(event: KeyboardEvent) {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.code !== "KeyR") return;
      event.preventDefault();
      if (!event.repeat) replay();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [playing, mode, replay]);

  // 푸는 중 새로고침·탭 닫기: 기록이 저장되지 않으므로 브라우저 경고
  useEffect(() => {
    if (!playing) return;
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [playing]);

  // 피드백·안내가 나오면 보이게 스크롤, 문제가 바뀌면 맨 위로
  const panelKey = round?.question.feedback ?? round?.question.notice ?? null;
  const followError = round?.question.followError ?? false;
  useEffect(() => {
    if (panelKey) panelRef.current?.scrollIntoView({ block: "nearest" });
  }, [panelKey, followError]);
  const questionIndex = round?.index ?? 0;
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [questionIndex]);

  function lockActions() {
    lockUntilRef.current = clockMs() + WRITE_ACTION_LOCK_MS;
  }

  function start(ids: string[], chapter: number | null) {
    if (ids.length === 0) return;
    const first = cardsById.get(ids[0]);
    flushSync(() => {
      setRound({
        queue: initialQueue(ids),
        index: 0,
        results: [],
        startedAt: Date.now(),
        finishedAt: null,
        question: FRESH_QUESTION,
        chapter,
      });
      setValue("");
      setSaveState("idle");
      setAudioBlocked(false);
    });
    // 모바일은 사용자 동작 안에서 포커스해야 키보드가 올라온다
    inputRef.current?.focus();
    lockActions();
    // 첫 발음은 시작 버튼을 누른 동작 안에서 재생한다 (자동 재생 차단 피하기)
    if (mode === "spell" && first) playWord(first.front);
  }

  /** 고른 카드로 다시 시작 (순서 설정과 푼 챕터는 그대로) */
  function restartWith(ids: readonly string[]) {
    const pick = new Set(ids);
    start(
      pickQuestionIds(cards.filter((item) => pick.has(item.id)), starredIds, { scope: "all", count: null, order: settings.order }),
      roundRef.current?.chapter ?? null,
    );
  }

  /** 챕터 범위로 시작하면 그 챕터를 이 덱의 마지막 챕터로 기억한다 */
  function startFromSettings() {
    if (scope.scope === "chapter" && scope.chapter !== null) saveLastChapter(deck.id, scope.chapter);
    start(pickQuestionIds(cards, starredIds, { ...settings, ...scope }), scope.chapter);
  }

  /** 결과 화면 '다음 챕터': 문제 수·순서는 그대로 두고 그 챕터를 바로 시작 */
  function startChapter(chapter: number) {
    saveLastChapter(deck.id, chapter);
    start(pickQuestionIds(cards, starredIds, { ...settings, scope: "chapter", chapter }), chapter);
  }

  function updateQuestion(patch: Partial<QuestionState>) {
    const current = roundRef.current;
    if (!current) return;
    setRound({ ...current, question: { ...current.question, ...patch } });
  }

  /** 첫 시도 결과만 남긴다 (라운드 끝에 다시 푸는 문제는 점수에 넣지 않는다) */
  function withFirstResult(current: Round, item: QueueEntry, result: Omit<FirstResult, "cardId" | "hintUsed">): Round {
    if (item.retry || current.results.some((saved) => saved.cardId === item.cardId)) return current;
    return {
      ...current,
      results: [...current.results, { cardId: item.cardId, hintUsed: current.question.hints > 0, ...result }],
    };
  }

  async function persist(done: Round) {
    setSaveState("saving");
    try {
      await saveStudySession({
        deckId: deck.id,
        mode,
        correct: done.results.filter((result) => result.correct).length,
        total: done.results.length,
        durationS: Math.min(((done.finishedAt ?? wallMs()) - done.startedAt) / 1000, STUDY_SESSION_MAX_SECONDS),
      });
      setSaveState("saved");
      checkAchievements();
    } catch (err) {
      setSaveState("failed");
      toast.error(toUserMessage(err, t("학습 기록을 저장하지 못했어요.")));
    }
  }

  function goNext(base?: Round) {
    const current = base ?? roundRef.current;
    if (!current || current.finishedAt !== null) return;
    const item = current.queue[current.index];
    const first = current.results.find((result) => result.cardId === item.cardId);
    const queue = afterQuestion(current.queue, item, first?.correct ?? true);
    const index = current.index + 1;
    setValue("");
    lockActions();
    if (index >= queue.length) {
      const done: Round = { ...current, queue, finishedAt: wallMs() };
      setRound(done);
      void persist(done);
      return;
    }
    setRound({ ...current, queue, index, question: FRESH_QUESTION });
    const next = cardsById.get(queue[index].cardId);
    if (mode === "spell" && next) playWord(next.front);
    inputRef.current?.focus();
  }

  function submit() {
    if (clockMs() < lockUntilRef.current) return;
    const current = roundRef.current;
    if (!current || current.finishedAt !== null) return;
    const item = current.queue[current.index];
    const target = cardsById.get(item.cardId);
    if (!target) return;
    const { feedback } = current.question;
    const text = valueRef.current;
    inputRef.current?.focus();

    if (feedback?.kind === "correct" || (feedback?.kind === "wrong" && !settings.followTyping)) {
      goNext();
      return;
    }
    if (feedback?.kind === "wrong") {
      if (!text.trim()) return;
      if (isAcceptedAnswer(text, target.front)) goNext();
      else updateQuestion({ followError: true });
      return;
    }

    const result = gradeAnswer(text, target, answerIndex);
    if (result.kind === "empty") return;
    setValue("");
    lockActions();
    if (result.kind === "wrong_ime") {
      updateQuestion({ notice: { kind: "wrong_ime" } });
      return;
    }
    if (result.kind === "other_word") {
      updateQuestion({ notice: { kind: "other_word", given: text.trim(), firstLetter: result.firstLetter } });
      return;
    }
    const correct = result.kind === "correct";
    const next = withFirstResult(current, item, { correct, given: text.trim(), gaveUp: false });
    const nextFeedback: Feedback = correct
      ? { kind: "correct" }
      : { kind: "wrong", given: text.trim(), answer: result.answer, almost: result.kind === "almost", gaveUp: false };
    setRound({ ...next, question: { ...next.question, notice: null, feedback: nextFeedback } });
    // 정답이면 받아쓰기는 발음을 한 번 더 들려준다
    if (correct && mode === "spell") playWord(target.front);
  }

  /** 모르겠어요: 정답을 보여 주고 오답으로 친다 */
  function giveUp() {
    const current = roundRef.current;
    if (!current || current.finishedAt !== null || current.question.feedback) return;
    const item = current.queue[current.index];
    const target = cardsById.get(item.cardId);
    if (!target) return;
    const next = withFirstResult(current, item, { correct: false, given: "", gaveUp: true });
    setRound({
      ...next,
      question: {
        ...next.question,
        notice: null,
        feedback: { kind: "wrong", given: "", answer: primaryAnswer(target.front), almost: false, gaveUp: true },
      },
    });
    setValue("");
    lockActions();
    inputRef.current?.focus();
  }

  /** 철자 1글자 차이를 정답으로 인정하고 다음 문제로 */
  function acceptAlmost() {
    const current = roundRef.current;
    const feedback = current?.question.feedback;
    if (!current || feedback?.kind !== "wrong" || !feedback.almost) return;
    const item = current.queue[current.index];
    const results = item.retry
      ? current.results
      : current.results.map((result) => (result.cardId === item.cardId ? { ...result, correct: true } : result));
    goNext({ ...current, results });
  }

  async function toggleCurrentStar() {
    if (!card || starBusy) return;
    const id = card.id;
    setStarBusy(true);
    try {
      const next = await toggleStar(id);
      setStates((prev) => withStarred(prev, id, next));
    } catch (err) {
      toast.error(toUserMessage(err, t("별표를 바꾸지 못했어요.")));
    } finally {
      setStarBusy(false);
    }
  }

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

  function changeMode(next: WriteMode) {
    if (next === mode) return;
    const href = `/study/${next}?deck=${deck.id}`;
    if (playing) setLeave({ href, replace: true });
    else router.replace(href);
  }

  function close() {
    const href = `/decks/${deck.id}`;
    if (playing) setLeave({ href, replace: false });
    else router.push(href);
  }

  function changeDeck(id: string) {
    if (id !== deck.id) router.replace(`/study/${mode}?deck=${id}`);
  }

  const header = (extra?: Pick<React.ComponentProps<typeof WriteHeader>, "progress" | "star" | "onSettings">) => (
    <WriteHeader
      title={deck.title}
      mode={mode}
      spellAvailable={spellAvailable}
      onModeChange={changeMode}
      onClose={close}
      {...extra}
    />
  );

  if (!round) {
    return (
      <div className="flex min-h-dvh flex-col bg-canvas">
        {header()}
        <WriteSetup
          mode={mode}
          deckId={deck.id}
          deckOptions={deckOptions}
          onDeckChange={changeDeck}
          langFront={deck.lang_front}
          cardCount={cards.length}
          starredCount={starredIds.size}
          chapters={chapters}
          chapter={lastChapter}
          onChapterChange={changeChapter}
          settings={settings}
          onSettingsChange={saveWriteSettings}
          spellStatus={spellStatus}
          onStart={startFromSettings}
          onUseWrite={() => changeMode("write")}
        />
      </div>
    );
  }

  if (round.finishedAt !== null) {
    const finished = round;
    const durationS = (round.finishedAt - round.startedAt) / 1000;
    const wrongIds = finished.results.filter((result) => !result.correct).map((result) => result.cardId);
    const doneChapter = finished.chapter;
    const nextChapter =
      doneChapter === null ? null : (chapters.find((item) => item.chapter > doneChapter)?.chapter ?? null);
    return (
      <div className="flex min-h-dvh flex-col bg-canvas">
        {header()}
        <WriteResult
          mode={mode}
          deckId={deck.id}
          chapter={finished.chapter}
          nextChapter={nextChapter}
          onNextChapter={() => {
            if (nextChapter !== null) startChapter(nextChapter);
          }}
          items={finished.results.map((result) => ({
            ...result,
            front: cardsById.get(result.cardId)?.front ?? "",
            back: cardsById.get(result.cardId)?.back ?? "",
          }))}
          durationS={durationS}
          saveState={saveState}
          onRetrySave={() => void persist(finished)}
          onRetryWrong={() => restartWith(wrongIds)}
          onSetup={() => {
            setRound(null);
            setValue("");
            setSaveState("idle");
            window.scrollTo({ top: 0 });
          }}
          onStarWrong={() => void starWrong(wrongIds)}
          starBusy={starBusy}
          unstarredWrongCount={wrongIds.filter((id) => !states.get(id)?.starred).length}
        />
      </div>
    );
  }

  if (!entry || !card) return null;

  const q = round.question;
  const feedback = q.feedback;
  const primary = primaryAnswer(card.front);
  const maxHints = hintLength(primary);
  const typingAllowed = !feedback || (feedback.kind === "wrong" && settings.followTyping);
  const firstResult = round.results.find((result) => result.cardId === entry.cardId);
  const isLast = round.index + 1 >= afterQuestion(round.queue, entry, firstResult?.correct ?? true).length;
  const placeholder = !feedback
    ? mode === "write"
      ? t("정답 단어를 입력하세요...")
      : t("들린 단어의 철자를 입력하세요...")
    : typingAllowed
      ? t("정답을 따라 입력하세요...")
      : t("Enter를 누르면 다음으로 넘어가요");
  const submitLabel = !feedback
    ? mode === "write"
      ? t("제출하기")
      : t("확인")
    : typingAllowed
      ? t("따라 쓰기 확인")
      : isLast
        ? t("결과 보기")
        : t("다음");

  let panel: React.ReactNode = null;
  if (feedback?.kind === "correct") {
    panel = (
      <section
        ref={panelRef}
        role="status"
        className="flex animate-in items-center gap-3 rounded-2xl border border-success/25 bg-success-soft/60 p-4 duration-300 fade-in zoom-in-95 sm:p-5"
      >
        <CircleCheck className="size-6 shrink-0 text-success" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-extrabold text-success-ink">{t("정답이에요{0}", { 0: q.hints > 0 ? t(" · 힌트 사용") : "" })}</p>
          <p className="font-mono text-lg font-extrabold break-words text-ink">{card.front}</p>
          {mode === "spell" && <p className="text-sm break-words whitespace-pre-line text-ink-muted">{card.back}</p>}
        </div>
      </section>
    );
  } else if (feedback?.kind === "wrong") {
    panel = (
      <section ref={panelRef} role="alert" className="flex flex-col gap-3 rounded-2xl border border-error/25 bg-error-soft/60 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CircleX className="size-5 shrink-0 text-error" aria-hidden />
            <span className="text-xs font-extrabold text-error-ink">
              {feedback.gaveUp ? t("모르겠어요 · 정답을 확인하세요") : feedback.almost ? t("오답 · 철자 1글자가 달라요") : t("오답")}
            </span>
          </div>
          {feedback.almost && (
            <Button size="xs" variant="outline" className="shrink-0 rounded-full" onMouseDown={keepFocus} onClick={acceptAlmost}>
              {t("정답으로 인정")}
            </Button>
          )}
        </div>
        <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-surface px-4 py-3">
          {!feedback.gaveUp && (
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-[11px] font-bold text-ink-subtle">{t("내 답 (철자 비교)")}</span>
              <DiffText parts={diffAnswer(feedback.given, feedback.answer)} />
            </div>
          )}
          <div className={cn("flex min-w-0 flex-col gap-1", !feedback.gaveUp && "text-right")}>
            <span className="text-[11px] font-bold text-ink-subtle">{t("정답")}</span>
            <p className="font-mono text-base font-extrabold break-words text-primary">{card.front}</p>
          </div>
        </div>
        {mode === "spell" && <p className="text-xs font-semibold break-words text-ink-muted">{t("뜻: {0}", { 0: card.back })}</p>}
        {settings.followTyping && (
          <p className="text-xs font-semibold text-error-ink">
            {t("따라 쓰기: 아래 입력창에 정답")}{" "}<strong className="font-mono">{primary}</strong>{t("를 한 번 입력해야 다음 문제로 넘어가요.")}
          </p>
        )}
        {q.followError && <p className="text-xs font-bold text-error-ink">{t("정답과 달라요. 철자를 확인하고 다시 입력해 주세요.")}</p>}
      </section>
    );
  } else if (q.notice) {
    panel = (
      <section
        ref={panelRef}
        role="status"
        className="flex items-center gap-2.5 rounded-2xl border border-coin/30 bg-coin-soft px-4 py-3.5 sm:px-5"
      >
        {q.notice.kind === "wrong_ime" ? (
          <Keyboard className="size-5 shrink-0 text-coin-ink" aria-hidden />
        ) : (
          <Lightbulb className="size-5 shrink-0 text-coin-ink" aria-hidden />
        )}
        <p className="text-xs font-bold text-coin-ink">
          {q.notice.kind === "wrong_ime"
            ? t("한글이 입력되었어요. 한/영 키를 눌러 영문으로 바꾼 뒤 다시 입력해 주세요. (오답 처리 안 됨)")
            : t("‘{0}’도 뜻이 비슷하지만 찾는 단어가 아니에요. 첫 글자는 ‘{1}’예요. (오답 처리 안 됨)", { 0: q.notice.given, 1: q.notice.firstLetter })}
        </p>
      </section>
    );
  }

  return (
    <div
      className="fixed inset-x-0 top-0 z-10 flex h-dvh flex-col bg-canvas"
      style={viewport ? { top: viewport.top, height: viewport.height } : undefined}
    >
      {header({
        progress: {
          position: round.index + 1,
          total: round.queue.length,
          correct: round.results.filter((result) => result.correct).length,
          done: round.index + (feedback ? 1 : 0),
        },
        star: {
          starred: states.get(card.id)?.starred ?? false,
          busy: starBusy,
          onToggle: () => void toggleCurrentStar(),
        },
        onSettings: () => setSettingsOpen(true),
      })}

      <main ref={mainRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-4 sm:gap-6 sm:px-6 sm:py-8">
          <section
            className={cn(
              "flex flex-col gap-5 rounded-2xl border border-border bg-surface p-5 sm:gap-6 sm:p-8",
              mode === "spell" && "items-center text-center",
            )}
          >
            <div className="flex w-full items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-bold text-primary">{WRITE_PROMPTS[mode]}</span>
                {entry.retry && <span className="rounded-full bg-coin-soft px-3 py-1 text-xs font-bold text-coin-ink">{t("다시 풀기")}</span>}
              </div>
              <span className="min-w-0 truncate text-xs font-medium text-ink-subtle">
                {mode === "write" ? t("따라 쓰기 {0}", { 0: settings.followTyping ? t("켬") : t("끔") }) : voiceLabel}
              </span>
            </div>

            {mode === "write" ? (
              <div className="flex flex-col gap-2 py-1 sm:py-3">
                <span className="text-xs font-bold text-ink-subtle">{t("뜻")}</span>
                <h1 className="text-2xl font-extrabold tracking-tight break-words whitespace-pre-line text-ink sm:text-3xl">
                  {card.back}
                </h1>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-4 py-1 sm:py-4">
                <Button
                  size="icon"
                  aria-label={t("발음 다시 듣기")}
                  onMouseDown={keepFocus}
                  onClick={() => replay()}
                  className={cn("size-16 rounded-full sm:size-24", audioBlocked && "ring-4 ring-coin/60")}
                >
                  <Volume2 className="size-7 sm:size-10" />
                </Button>
                {audioBlocked && (
                  <p role="status" className="text-xs font-bold text-coin-ink">
                    {t("소리가 나지 않았어요. 재생 버튼을 눌러 들어 보세요.")}
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    onMouseDown={keepFocus}
                    onClick={() => replay()}
                    data-icon="inline-start"
                    className="rounded-full bg-primary-soft text-xs font-extrabold text-primary hover:bg-primary-soft/70"
                  >
                    <RotateCcw />
                    {t("다시 듣기 (Alt+R)")}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onMouseDown={keepFocus}
                    onClick={() => replay(SPELL_SLOW_RATE)}
                    data-icon="inline-start"
                    className="rounded-full bg-canvas text-xs font-bold"
                  >
                    <Snail className="text-ink-muted" />
                    {t("느리게 {0}x", { 0: SPELL_SLOW_RATE })}
                  </Button>
                </div>
              </div>
            )}

            <div className="flex w-full flex-col gap-3 border-t border-border pt-5 text-left">
              <div className={cn("flex flex-wrap items-center gap-2.5", mode === "spell" && "justify-between")}>
                {mode === "spell" && (
                  <HintButton
                    icon={q.meaningOpen ? EyeOff : Eye}
                    aria-pressed={q.meaningOpen}
                    onClick={() => updateQuestion({ meaningOpen: !q.meaningOpen })}
                  >
                    {q.meaningOpen ? t("뜻 숨기기") : t("뜻 보기")}
                  </HintButton>
                )}
                <HintButton
                  icon={Lightbulb}
                  disabled={feedback !== null || q.hints >= maxHints}
                  onClick={() => updateQuestion({ hints: Math.min(q.hints + 1, maxHints) })}
                >
                  {t("앞 글자 힌트{0}", { 0: q.hints > 0 ? ` (${q.hints}/${maxHints})` : "" })}
                </HintButton>
                {example && (
                  <HintButton
                    icon={Quote}
                    aria-pressed={q.exampleOpen}
                    onClick={() => updateQuestion({ exampleOpen: !q.exampleOpen })}
                  >
                    {t("예문 힌트")}
                  </HintButton>
                )}
              </div>
              {mode === "spell" && q.meaningOpen && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-canvas px-4 py-3">
                  <span className="shrink-0 text-xs font-bold text-ink-subtle">{t("뜻")}</span>
                  <span className="text-right text-sm font-extrabold break-words whitespace-pre-line text-ink">{card.back}</span>
                </div>
              )}
              {q.hints > 0 && <LetterHintBox answer={primary} revealed={q.hints} />}
              {example && q.exampleOpen && <ExampleHintBox sentence={example} />}
            </div>
          </section>

          {panel}
        </div>
      </main>

      <div className="shrink-0 px-4 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-6">
        <section className="mx-auto flex w-full max-w-2xl flex-col gap-3 rounded-2xl border border-border bg-surface p-4 sm:p-5">
          <Input
            ref={inputRef}
            type="text"
            aria-label={mode === "write" ? t("단어 입력") : t("철자 입력")}
            value={value}
            onChange={(event) => {
              if (!typingAllowed) return;
              setValue(event.target.value);
              if (q.followError) updateQuestion({ followError: false });
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              // 한글 조합을 끝내는 Enter는 제출이 아니다
              if (event.nativeEvent.isComposing || event.keyCode === 229) return;
              event.preventDefault();
              if (!event.repeat) submit();
            }}
            lang={deck.lang_front}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={placeholder}
            className="h-12 rounded-xl bg-canvas px-4 text-base font-semibold text-ink placeholder:text-ink-subtle focus-visible:bg-surface md:text-base"
          />
          <div className="flex items-center gap-3">
            {!feedback && (
              <Button variant="outline" size="lg" className="rounded-xl text-xs font-bold text-ink-muted" onMouseDown={keepFocus} onClick={giveUp}>
                {t("모르겠어요")}
              </Button>
            )}
            <Button size="lg" className="flex-1 gap-2 rounded-xl text-sm font-extrabold" onMouseDown={keepFocus} onClick={submit}>
              {submitLabel}
              <span className="hidden font-mono text-xs opacity-85 sm:inline">Enter</span>
            </Button>
          </div>
        </section>
      </div>

      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent finalFocus={inputRef}>
          <DialogHeader>
            <DialogTitle>{t("{0} 설정", { 0: WRITE_MODE_LABELS[mode] })}</DialogTitle>
            <DialogDescription>{t("범위·문제 수·순서는 다음에 시작할 때 적용돼요.")}</DialogDescription>
          </DialogHeader>
          <WriteSettingsFields
            settings={settings}
            onChange={saveWriteSettings}
            idPrefix="write-dialog"
            chapters={chapters}
            chapter={lastChapter}
            onChapterChange={changeChapter}
          />
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={leave !== null}
        onOpenChange={(open) => {
          if (!open) setLeave(null);
        }}
        title={t("학습을 그만둘까요?")}
        description={t("지금 나가면 이번 학습 기록은 저장되지 않아요.")}
        confirmLabel={t("나가기")}
        onConfirm={async () => {
          if (!leave) return;
          if (leave.replace) router.replace(leave.href);
          else router.push(leave.href);
        }}
      />
    </div>
  );
}
