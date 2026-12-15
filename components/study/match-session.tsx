"use client";

import { cn } from "cn";
import { CircleDollarSign, Layers, LoaderCircle, Repeat, SlidersHorizontal, Trophy, Zap } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/page-state";
import { StudyMessage, StudyTopBar } from "@/components/study/study-chrome";
import type { SaveState } from "@/components/study/write-result";
import { ScopeField } from "@/components/study/write-setup";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useDeckData } from "@/hooks/use-deck-data";
import { saveLastChapter, useLastChapter } from "@/hooks/use-last-chapter";
import {
  CHAPTER_LABEL,
  MATCH_MIN_PAIRS,
  MATCH_PAIRS,
  MATCH_PENALTY_MS,
  MATCH_WRONG_FLASH_MS,
  STUDY_MODE_LABELS,
  STUDY_SESSION_MAX_SECONDS,
  type WriteScope,
} from "@/lib/constants";
import { saveMatchResult, toUserMessage } from "@/lib/data";
import { formatNumber } from "@/lib/format";
import { buildMatchTiles, formatMatchTime, isMatchPair, type MatchTile, pickMatchCards } from "@/lib/match";
import type { CardRow, CardStateRow, Deck, MatchResult } from "@/lib/types";
import { listChapters, pickQuestionIds, resolveScope } from "@/lib/write-quiz";

const MATCH_LABEL = STUDY_MODE_LABELS.match;
const PENALTY_SECONDS = MATCH_PENALTY_MS / 1000;

type Game = {
  tiles: MatchTile[];
  pairs: number;
  /** 짝을 맞힌 카드 id */
  matched: string[];
  /** 고른 타일 key */
  selected: string | null;
  /** 틀린 짝으로 잠깐 표시하는 타일 key */
  wrong: string[];
  mistakes: number;
  /** performance.now() 기준 시작 시각 */
  startedAt: number;
  /** 끝난 기록 (틀린 짝 벌점 포함, ms) */
  finalMs: number | null;
  /** 챕터 범위로 한 판이면 그 챕터 (결과 화면에 표시) */
  chapter: number | null;
};

type Save = { state: SaveState; result: MatchResult | null };

function MatchFrame({ title, closeHref, right, children }: { title: string; closeHref: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <StudyTopBar title={title} closeHref={closeHref} right={right} />
      {children}
    </div>
  );
}

/** /study/match?deck= : 범위 고르기 → 짝맞추기 → 결과 */
export function MatchSession({ deckId }: { deckId: string }) {
  const { deck, cards, states, loading, error, notFound, reload } = useDeckData(deckId);

  if (loading) {
    return (
      <MatchFrame title={MATCH_LABEL} closeHref={`/decks/${deckId}`}>
        <LoadingState />
      </MatchFrame>
    );
  }
  if (error) {
    return (
      <MatchFrame title={MATCH_LABEL} closeHref={`/decks/${deckId}`}>
        <div className="mx-auto w-full max-w-md px-4 py-10">
          <ErrorState onRetry={reload} />
        </div>
      </MatchFrame>
    );
  }
  if (notFound || !deck || !cards) {
    return (
      <MatchFrame title={MATCH_LABEL} closeHref="/decks">
        <StudyMessage
          title="덱을 찾을 수 없어요"
          actions={
            <Link href="/decks" className={buttonVariants()}>
              내 덱으로
            </Link>
          }
        />
      </MatchFrame>
    );
  }
  return <MatchGame deck={deck} cards={cards} states={states} />;
}

/** 저장 결과에 따른 안내 (보상을 받았으면 보상 표시) */
function SaveMessage({ save, onRetry }: { save: Save; onRetry: () => void }) {
  if (save.state === "failed") {
    return (
      <div role="status" className="flex items-center gap-2 text-xs font-semibold text-ink-muted">
        기록을 저장하지 못했어요
        <Button size="xs" variant="outline" onClick={onRetry}>
          다시 저장
        </Button>
      </div>
    );
  }
  const result = save.result;
  if (save.state !== "saved" || !result) {
    return (
      <p role="status" className="flex items-center gap-1.5 text-xs font-semibold text-ink-subtle">
        <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
        기록 저장 중…
      </p>
    );
  }
  if (result.coins > 0 || result.xp > 0) {
    return (
      <div role="status" className="flex flex-col items-center gap-2">
        <div className="flex flex-wrap justify-center gap-2">
          <span className="flex items-center gap-1.5 rounded-full bg-coin-soft px-3 py-1.5 text-sm font-extrabold text-coin-ink tabular-nums">
            <CircleDollarSign className="size-4 text-coin" aria-hidden />+{formatNumber(result.coins)} 코인
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-xp-soft px-3 py-1.5 text-sm font-extrabold text-xp-ink tabular-nums">
            <Zap className="size-4 fill-xp text-xp" aria-hidden />+{formatNumber(result.xp)} XP
          </span>
        </div>
        <p className="text-xs font-semibold text-ink-muted">기록을 깨서 보상을 받았어요</p>
      </div>
    );
  }
  const messages: Record<NonNullable<MatchResult["skip_reason"]>, string> = {
    practice: `카드가 ${MATCH_PAIRS}장보다 적어 기록 없이 연습했어요`,
    too_fast: "너무 빨리 끝나 기록으로 치지 않았어요",
    not_record: "기록을 저장했어요",
    first_record: "첫 기록이에요. 다음에 이 기록을 깨면 보상을 받아요",
    daily_cap: "오늘 받을 수 있는 기록 보상은 다 받았어요",
  };
  return (
    <p role="status" className="text-xs font-semibold text-ink-muted">
      {result.skip_reason ? messages[result.skip_reason] : "기록을 저장했어요"}
    </p>
  );
}

function MatchGame({ deck, cards, states }: { deck: Deck; cards: CardRow[]; states: Map<string, CardStateRow> }) {
  const { refreshProfile, checkAchievements } = useAuth();
  const [scope, setScope] = useState<WriteScope>("all");
  // 핸들러는 ref로 최신 판을 읽는다 (빠르게 연달아 눌러도 한 번씩 처리)
  const [game, setGameState] = useState<Game | null>(null);
  const gameRef = useRef<Game | null>(null);
  const [now, setNow] = useState(0);
  const [save, setSave] = useState<Save>({ state: "idle", result: null });
  const timersRef = useRef({ wrong: 0 });

  const setGame = useCallback((next: Game | null) => {
    gameRef.current = next;
    setGameState(next);
  }, []);

  const cardsById = useMemo(() => new Map(cards.map((card) => [card.id, card])), [cards]);
  const starredIds = useMemo(
    () => new Set(cards.filter((card) => states.get(card.id)?.starred).map((card) => card.id)),
    [cards, states],
  );
  const chapters = useMemo(() => listChapters(cards), [cards]);
  const lastChapter = useLastChapter(deck.id);
  const { scope: poolScope, chapter: poolChapter } = resolveScope({ scope, chapter: lastChapter }, chapters);
  const pool = useMemo(
    () =>
      pickQuestionIds(cards, starredIds, { scope: poolScope, chapter: poolChapter, count: null, order: "deck" }).flatMap(
        (id) => cardsById.get(id) ?? [],
      ),
    [cards, starredIds, poolScope, poolChapter, cardsById],
  );
  const playablePairs = useMemo(() => pickMatchCards(pool, MATCH_PAIRS).length, [pool]);

  const playing = game !== null && game.finalMs === null;
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setNow(performance.now()), 100);
    return () => window.clearInterval(timer);
  }, [playing]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => window.clearTimeout(timers.wrong);
  }, []);

  /**
   * 같은 범위에서 카드를 새로 골라 시작 (챕터 범위면 그 챕터를 이 덱의 마지막 챕터로 기억).
   * at: 누른 시각 (event.timeStamp, performance.now()와 같은 기준)
   */
  function start(at: number) {
    if (poolScope === "chapter" && poolChapter !== null) saveLastChapter(deck.id, poolChapter);
    const shuffled = pickQuestionIds(cards, starredIds, {
      scope: poolScope,
      chapter: poolChapter,
      count: null,
      order: "shuffle",
    });
    const picked = pickMatchCards(
      shuffled.flatMap((id) => cardsById.get(id) ?? []),
      MATCH_PAIRS,
    );
    if (picked.length < MATCH_MIN_PAIRS) return;
    window.clearTimeout(timersRef.current.wrong);
    setNow(at);
    setSave({ state: "idle", result: null });
    setGame({
      tiles: buildMatchTiles(picked),
      pairs: picked.length,
      matched: [],
      selected: null,
      wrong: [],
      mistakes: 0,
      startedAt: at,
      finalMs: null,
      chapter: poolScope === "chapter" ? poolChapter : null,
    });
  }

  async function persist(done: Game) {
    if (done.finalMs === null) return;
    setSave({ state: "saving", result: null });
    try {
      const result = await saveMatchResult({ deckId: deck.id, pairs: done.pairs, durationMs: done.finalMs });
      // 헤더의 코인·XP를 최신으로
      if (result.coins > 0 || result.xp > 0) void refreshProfile();
      else checkAchievements();
      if (gameRef.current === done) setSave({ state: "saved", result });
    } catch (err) {
      if (gameRef.current === done) setSave({ state: "failed", result: null });
      toast.error(toUserMessage(err, "기록을 저장하지 못했어요."));
    }
  }

  /** at: 누른 시각 (event.timeStamp) */
  function pick(tile: MatchTile, at: number) {
    const current = gameRef.current;
    if (!current || current.finalMs !== null || current.matched.includes(tile.cardId)) return;
    if (current.selected === null || current.selected === tile.key) {
      setGame({ ...current, selected: current.selected === tile.key ? null : tile.key, wrong: [] });
      return;
    }
    const first = current.tiles.find((item) => item.key === current.selected);
    // 같은 쪽(단어끼리·뜻끼리)을 누르면 고른 타일만 바꾼다
    if (!first || first.side === tile.side) {
      setGame({ ...current, selected: tile.key, wrong: [] });
      return;
    }
    window.clearTimeout(timersRef.current.wrong);
    if (isMatchPair(first, tile)) {
      const matched = [...current.matched, tile.cardId];
      if (matched.length < current.pairs) {
        setGame({ ...current, matched, selected: null, wrong: [] });
        return;
      }
      const finalMs = Math.min(
        at - current.startedAt + current.mistakes * MATCH_PENALTY_MS,
        STUDY_SESSION_MAX_SECONDS * 1000,
      );
      const done: Game = { ...current, matched, selected: null, wrong: [], finalMs };
      setGame(done);
      void persist(done);
      return;
    }
    setGame({ ...current, selected: null, wrong: [first.key, tile.key], mistakes: current.mistakes + 1 });
    timersRef.current.wrong = window.setTimeout(() => {
      const latest = gameRef.current;
      if (latest && latest.wrong.length > 0) setGame({ ...latest, wrong: [] });
    }, MATCH_WRONG_FLASH_MS);
  }

  const title = `${MATCH_LABEL} · ${deck.title}`;
  const closeHref = `/decks/${deck.id}`;

  if (!game) {
    const practice = playablePairs >= MATCH_MIN_PAIRS && playablePairs < MATCH_PAIRS;
    return (
      <MatchFrame title={title} closeHref={closeHref}>
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-6 sm:gap-6 sm:px-6 sm:py-10">
          <section className="flex flex-col gap-6 rounded-2xl border border-border bg-surface p-5 sm:p-8">
            <div className="flex flex-col items-start gap-3">
              <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-bold text-primary">단어와 뜻 짝맞추기</span>
              <p className="text-sm text-pretty text-ink-muted">
                단어 {MATCH_PAIRS}개와 뜻 {MATCH_PAIRS}개를 빨리 짝지어 보세요. 틀린 짝을 고르면 {PENALTY_SECONDS}초가 더해져요.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-xs font-bold text-ink">범위</p>
              <ScopeField
                idPrefix="match-setup"
                scope={scope}
                onScopeChange={setScope}
                chapters={chapters}
                chapter={lastChapter}
                onChapterChange={(chapter) => saveLastChapter(deck.id, chapter)}
              />
              <p className="text-xs text-ink-muted">
                카드 {formatNumber(pool.length)}장
                {practice && ` · 짝이 ${MATCH_PAIRS}쌍보다 적어 기록 없이 연습해요`}
              </p>
            </div>
          </section>

          {playablePairs < MATCH_MIN_PAIRS ? (
            <EmptyState
              icon={Layers}
              title="짝을 만들 카드가 모자라요"
              description={`범위 안에 카드가 ${MATCH_MIN_PAIRS}장 이상 있어야 시작할 수 있어요.`}
              action={
                poolScope !== "all" ? (
                  <Button variant="secondary" onClick={() => setScope("all")}>
                    전체로 바꾸기
                  </Button>
                ) : (
                  <Link href={`/decks/${deck.id}/edit`} className={buttonVariants()}>
                    단어 넣기
                  </Link>
                )
              }
            />
          ) : (
            <Button
              size="lg"
              className="h-12 w-full rounded-xl text-sm font-extrabold"
              onClick={(event) => start(event.timeStamp)}
            >
              {formatNumber(playablePairs)}쌍 시작
            </Button>
          )}
        </div>
      </MatchFrame>
    );
  }

  if (game.finalMs === null) {
    const elapsedMs = Math.max(0, now - game.startedAt) + game.mistakes * MATCH_PENALTY_MS;
    return (
      <MatchFrame
        title={title}
        closeHref={closeHref}
        right={
          <div className="flex shrink-0 items-center gap-3 pr-2 text-sm font-extrabold tabular-nums">
            <span className="text-ink-muted">
              {game.matched.length} / {game.pairs}
            </span>
            <span className="min-w-14 text-right text-ink">{formatMatchTime(elapsedMs)}</span>
          </div>
        }
      >
        <main className="mx-auto grid w-full max-w-3xl grid-cols-2 gap-2 px-3 py-4 sm:grid-cols-3 sm:gap-3 sm:px-6 sm:py-8 lg:grid-cols-4">
          {game.tiles.map((tile) => {
            const matched = game.matched.includes(tile.cardId);
            const selected = game.selected === tile.key;
            const wrong = game.wrong.includes(tile.key);
            return (
              <button
                key={tile.key}
                type="button"
                onClick={(event) => pick(tile, event.timeStamp)}
                disabled={matched}
                aria-hidden={matched || undefined}
                aria-pressed={selected}
                className={cn(
                  "flex min-h-24 items-center justify-center rounded-2xl border border-border bg-surface p-3 text-center text-sm break-words whitespace-pre-line text-ink transition-colors hover:bg-surface-subtle sm:min-h-28",
                  tile.side === "front" ? "font-extrabold" : "font-medium",
                  selected && "border-primary bg-primary-soft text-primary hover:bg-primary-soft",
                  wrong && "border-error bg-error-soft text-error-ink hover:bg-error-soft",
                  matched && "invisible",
                )}
              >
                <span className="line-clamp-6">{tile.text}</span>
              </button>
            );
          })}
        </main>
        <p className="sr-only" aria-live="polite">
          {game.wrong.length > 0
            ? `틀린 짝이에요. ${PENALTY_SECONDS}초가 더해져요`
            : `${game.pairs}쌍 중 ${game.matched.length}쌍을 맞혔어요`}
        </p>
      </MatchFrame>
    );
  }

  const finished = game;
  const finalMs = game.finalMs;
  const result = save.result;
  const saving = save.state === "saving";
  return (
    <MatchFrame title={title} closeHref={closeHref}>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-6 sm:gap-6 sm:px-6 sm:py-10">
        <section className="flex flex-col items-center gap-5 rounded-2xl border border-border bg-surface p-6 text-center sm:p-8">
          <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-bold text-primary">
            {MATCH_LABEL} 결과{finished.chapter !== null && ` · ${CHAPTER_LABEL} ${finished.chapter}`}
          </span>
          <div className="flex flex-col items-center gap-2">
            {result?.is_record && (
              <span className="flex items-center gap-1 rounded-full bg-success-soft px-3 py-1 text-xs font-extrabold text-success-ink">
                <Trophy className="size-3.5" aria-hidden />새 기록
              </span>
            )}
            <p className="text-5xl font-extrabold text-ink tabular-nums">{formatMatchTime(finalMs)}</p>
            <p className="text-sm font-bold text-ink-muted">걸린 시간</p>
          </div>
          <dl className="grid w-full grid-cols-2 gap-2">
            <div className="rounded-xl bg-canvas px-2 py-3">
              <dt className="text-[11px] font-bold text-ink-subtle">내 최고 기록</dt>
              <dd className="mt-0.5 text-sm font-extrabold text-ink tabular-nums">
                {result?.best_ms != null ? formatMatchTime(result.best_ms) : "-"}
              </dd>
            </div>
            <div className="rounded-xl bg-canvas px-2 py-3">
              <dt className="text-[11px] font-bold text-ink-subtle">틀린 짝</dt>
              <dd className="mt-0.5 text-sm font-extrabold text-ink tabular-nums">
                {formatNumber(finished.mistakes)}번{finished.mistakes > 0 && ` (+${formatNumber(finished.mistakes * PENALTY_SECONDS)}초)`}
              </dd>
            </div>
          </dl>
          <SaveMessage save={save} onRetry={() => void persist(finished)} />
        </section>

        <div className="grid grid-cols-2 gap-2">
          <Button
            size="lg"
            onClick={(event) => start(event.timeStamp)}
            disabled={saving}
            data-icon="inline-start"
            className="col-span-2"
          >
            <Repeat />
            다시 하기
          </Button>
          <Button size="lg" variant="secondary" onClick={() => setGame(null)} disabled={saving} data-icon="inline-start">
            <SlidersHorizontal />
            범위 바꾸기
          </Button>
          <Link href={closeHref} className={buttonVariants({ variant: "outline", size: "lg" })}>
            덱으로
          </Link>
        </div>
      </div>
    </MatchFrame>
  );
}
