"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { loadCardIndex, loadStates, loadTodayLogs, type CardIndex } from "@/lib/data";
import { seoulDate } from "@/lib/day";
import { memoryStats } from "@/lib/fsrs";
import { buildQueue, countToday, type QueueCounts } from "@/lib/queue";
import type { CardStateRow, TodayLog } from "@/lib/types";

/** chapters: 덱에 있는 챕터 번호 (묶지 않았으면 비어 있음). mastered · retention은 memoryStats 참고 */
export type DeckOverview = {
  cardCount: number;
  chapters: ReadonlySet<number>;
  queue: QueueCounts;
  mastered: number;
  retention: number | null;
};

type Loaded = { cards: CardIndex[]; states: Map<string, CardStateRow>; todayLogs: TodayLog[] };

async function fetchOverview(): Promise<Loaded> {
  const [cards, states, todayLogs] = await Promise.all([loadCardIndex(), loadStates(), loadTodayLogs(seoulDate())]);
  return { cards, states, todayLogs };
}

/** 홈·덱 목록용: 오늘 복습할 카드 수(전체·덱별), todayReviews는 오늘 FSRS 복습 횟수(일일 목표 링) */
export function useStudyOverview() {
  const { profile } = useAuth();
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState(false);

  // 처음 불러오기: 결과가 온 뒤에만 상태를 바꾼다 (화면을 떠났으면 버림)
  useEffect(() => {
    let active = true;
    fetchOverview().then(
      (next) => active && setData(next),
      () => active && setError(true),
    );
    return () => {
      active = false;
    };
  }, []);

  const load = useCallback(async () => {
    setError(false);
    try {
      setData(await fetchOverview());
    } catch {
      setError(true);
    }
  }, []);

  const summary = useMemo(() => {
    if (!data || !profile) return null;
    const { newDone, reviewDone } = countToday(data.todayLogs);
    const base = {
      states: data.states,
      now: new Date(),
      newLimit: profile.daily_new_limit,
      reviewLimit: profile.daily_review_limit,
      todayNewDone: newDone,
      todayReviewDone: reviewDone,
    };
    const byDeckCards = new Map<string, CardIndex[]>();
    for (const card of data.cards) {
      const list = byDeckCards.get(card.deck_id);
      if (list) list.push(card);
      else byDeckCards.set(card.deck_id, [card]);
    }
    const byDeck = new Map<string, DeckOverview>();
    for (const [deckId, cards] of byDeckCards) {
      const chapters = new Set(cards.flatMap((card) => (card.chapter === null ? [] : [card.chapter])));
      const rows = cards.flatMap((card) => data.states.get(card.id) ?? []);
      byDeck.set(deckId, {
        cardCount: cards.length,
        chapters,
        queue: buildQueue({ ...base, cards }).counts,
        ...memoryStats(rows, base.now),
      });
    }
    return { total: buildQueue({ ...base, cards: data.cards }).counts, byDeck, todayReviews: data.todayLogs.length };
  }, [data, profile]);

  return { summary, loading: !summary && !error, error, reload: load };
}
