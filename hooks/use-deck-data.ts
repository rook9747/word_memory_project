"use client";

import { useCallback, useEffect, useState } from "react";
import { useLibrary } from "@/contexts/LibraryContext";
import { loadCards, loadStates } from "@/lib/data";
import type { CardRow, CardStateRow } from "@/lib/types";

async function fetchDeckData(deckId: string) {
  const [cards, states] = await Promise.all([loadCards(deckId), loadStates()]);
  return { cards, states };
}

/** 덱 하나의 카드와 내 학습 상태 */
export function useDeckData(deckId: string) {
  const { decks, loading: libraryLoading, error: libraryError, reload: reloadLibrary } = useLibrary();
  const deck = decks.find((item) => item.id === deckId) ?? null;
  const [cards, setCards] = useState<CardRow[] | null>(null);
  const [states, setStates] = useState<Map<string, CardStateRow>>(() => new Map());
  const [error, setError] = useState(false);

  // 덱이 바뀌면 다시 불러온다: 결과가 온 뒤에만 상태를 바꾼다 (다른 덱으로 넘어갔으면 버림)
  useEffect(() => {
    let active = true;
    fetchDeckData(deckId).then(
      (next) => {
        if (!active) return;
        setCards(next.cards);
        setStates(next.states);
        setError(false);
      },
      () => active && setError(true),
    );
    return () => {
      active = false;
    };
  }, [deckId]);

  const reload = useCallback(async () => {
    setError(false);
    try {
      const next = await fetchDeckData(deckId);
      setCards(next.cards);
      setStates(next.states);
    } catch {
      setError(true);
    }
  }, [deckId]);

  return {
    deck,
    cards,
    states,
    setCards,
    setStates,
    loading: libraryLoading || (cards === null && !error),
    error: error || libraryError,
    notFound: !libraryLoading && !libraryError && deck === null,
    reload: async () => {
      await Promise.all([reload(), reloadLibrary()]);
    },
  };
}
