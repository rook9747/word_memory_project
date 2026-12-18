"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { loadDecks, loadFolders } from "@/lib/data";
import type { Deck, Folder } from "@/lib/types";
import { t } from "@/lib/i18n";

type LibraryContextValue = {
  folders: Folder[];
  decks: Deck[];
  loading: boolean;
  error: boolean;
  reload: () => Promise<void>;
  /** 저장에 성공한 덱 값을 다시 불러오지 않고 목록에 반영 */
  patchDeck: (deckId: string, patch: Partial<Deck>) => void;
  /** 저장에 성공한 덱 순서를 다시 불러오지 않고 목록에 반영 (deckIds 순서대로) */
  setDeckOrder: (deckIds: string[]) => void;
};

const LibraryContext = createContext<LibraryContextValue | null>(null);

/** 사이드바·덱 목록·덱 편집이 함께 쓰는 폴더와 덱 목록 */
export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [folders, setFolders] = useState<Folder[]>([]);
  const [decks, setDecks] = useState<Deck[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const reload = useCallback(async () => {
    if (!userId) return;
    try {
      setError(false);
      const [nextFolders, nextDecks] = await Promise.all([loadFolders(), loadDecks()]);
      setFolders(nextFolders);
      setDecks(nextDecks);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  // 로그아웃하면 목록을 비운다 (effect 대신 렌더 중에 맞춘다)
  const [shownUserId, setShownUserId] = useState(userId);
  if (shownUserId !== userId) {
    setShownUserId(userId);
    if (!userId) {
      setFolders([]);
      setDecks([]);
      setLoading(true);
    }
  }

  // 사용자가 정해지면 불러온다: 결과가 온 뒤에만 상태를 바꾼다 (그사이 사용자가 바뀌었으면 버림)
  useEffect(() => {
    if (!userId) return;
    let active = true;
    Promise.all([loadFolders(), loadDecks()]).then(
      ([nextFolders, nextDecks]) => {
        if (!active) return;
        setFolders(nextFolders);
        setDecks(nextDecks);
        setError(false);
        setLoading(false);
      },
      () => {
        if (!active) return;
        setError(true);
        setLoading(false);
      },
    );
    return () => {
      active = false;
    };
  }, [userId]);

  const patchDeck = useCallback((deckId: string, patch: Partial<Deck>) => {
    setDecks((current) => current.map((deck) => (deck.id === deckId ? { ...deck, ...patch } : deck)));
  }, []);

  const setDeckOrder = useCallback((deckIds: string[]) => {
    const rank = new Map(deckIds.map((id, index) => [id, index]));
    setDecks((current) =>
      current
        .map((deck) => {
          const index = rank.get(deck.id);
          return index === undefined ? deck : { ...deck, position: index + 1 };
        })
        .sort((a, b) => (rank.get(a.id) ?? rank.size) - (rank.get(b.id) ?? rank.size)),
    );
  }, []);

  const value = useMemo(
    () => ({ folders, decks, loading, error, reload, patchDeck, setDeckOrder }),
    [folders, decks, loading, error, reload, patchDeck, setDeckOrder],
  );
  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryContextValue {
  const context = useContext(LibraryContext);
  if (!context) throw new Error(t("useLibrary는 LibraryProvider 안에서만 쓸 수 있어요."));
  return context;
}
