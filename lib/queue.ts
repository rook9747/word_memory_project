import { CARD_STATES, LEARN_AHEAD_MINUTES } from "@/lib/constants";
import type { CardStateRow, TodayLog } from "@/lib/types";

export type QueueKind = "due" | "learning" | "new";

export type QueueEntry<C extends { id: string }> = {
  card: C;
  state: CardStateRow | null;
  kind: QueueKind;
};

export type QueueCounts = { due: number; learning: number; new: number; total: number };

/** 오늘 이미 처리한 신규·복습 수 (평가 직전 상태 기준) */
export function countToday(logs: readonly TodayLog[]): { newDone: number; reviewDone: number } {
  let newDone = 0;
  let reviewDone = 0;
  for (const log of logs) {
    if (log.state === CARD_STATES.New) newDone += 1;
    else if (log.state === CARD_STATES.Review) reviewDone += 1;
  }
  return { newDone, reviewDone };
}

/**
 * 오늘의 복습 큐: 기한 지난 복습 카드 → 학습 중 카드 → 신규 카드.
 * 신규·복습은 일일 한도에서 오늘 이미 본 수를 뺀 만큼만, 학습 중 카드는 한도 없이 넣는다.
 */
export function buildQueue<C extends { id: string; position?: number }>(params: {
  cards: readonly C[];
  states: ReadonlyMap<string, CardStateRow>;
  now: Date;
  newLimit: number;
  reviewLimit: number;
  todayNewDone: number;
  todayReviewDone: number;
}): { entries: QueueEntry<C>[]; counts: QueueCounts } {
  const nowMs = params.now.getTime();
  const due: QueueEntry<C>[] = [];
  const learning: QueueEntry<C>[] = [];
  const fresh: QueueEntry<C>[] = [];

  for (const card of params.cards) {
    const state = params.states.get(card.id) ?? null;
    if (!state || state.state === CARD_STATES.New) {
      fresh.push({ card, state, kind: "new" });
      continue;
    }
    if (new Date(state.due).getTime() > nowMs) continue;
    if (state.state === CARD_STATES.Review) due.push({ card, state, kind: "due" });
    else learning.push({ card, state, kind: "learning" });
  }

  const byDue = (a: QueueEntry<C>, b: QueueEntry<C>) =>
    new Date(a.state!.due).getTime() - new Date(b.state!.due).getTime();
  due.sort(byDue);
  learning.sort(byDue);
  fresh.sort((a, b) => (a.card.position ?? 0) - (b.card.position ?? 0));

  const reviewLeft = Math.max(0, params.reviewLimit - params.todayReviewDone);
  const newLeft = Math.max(0, params.newLimit - params.todayNewDone);
  const dueTaken = due.slice(0, reviewLeft);
  const newTaken = fresh.slice(0, newLeft);

  const entries = [...dueTaken, ...learning, ...newTaken];
  return {
    entries,
    counts: {
      due: dueTaken.length,
      learning: learning.length,
      new: newTaken.length,
      total: entries.length,
    },
  };
}

/** 세션 중 다시 보여줄 학습 중 카드 (due: ms) */
export type PendingCard = { id: string; due: number };

/**
 * 다음 카드 고르기: 기한이 된 학습 중 카드 → 큐의 다음 카드 →
 * (큐가 비었으면) LEARN_AHEAD_MINUTES 안에 기한이 오는 학습 중 카드를 미리.
 */
export function pickNext(
  queue: readonly string[],
  pending: readonly PendingCard[],
  nowMs: number,
): { current: string | null; queue: string[]; pending: PendingCard[] } {
  const sorted = [...pending].sort((a, b) => a.due - b.due);
  const earliest = sorted[0];
  if (earliest && earliest.due <= nowMs) {
    return { current: earliest.id, queue: [...queue], pending: sorted.slice(1) };
  }
  if (queue.length > 0) {
    return { current: queue[0], queue: queue.slice(1), pending: sorted };
  }
  if (earliest && earliest.due - nowMs <= LEARN_AHEAD_MINUTES * 60_000) {
    return { current: earliest.id, queue: [], pending: sorted.slice(1) };
  }
  return { current: null, queue: [], pending: sorted };
}
