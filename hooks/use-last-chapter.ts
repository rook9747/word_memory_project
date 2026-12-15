"use client";

import { useSyncExternalStore } from "react";
import { LAST_CHAPTER_STORAGE_KEY } from "@/lib/constants";

/** 덱 id → 마지막으로 고른 챕터 번호 */
type LastChapters = Record<string, number>;

function parse(raw: string | null): LastChapters {
  if (!raw) return {};
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data)) return {};
    const result: LastChapters = {};
    for (const [deckId, chapter] of Object.entries(data)) {
      if (typeof chapter === "number" && Number.isInteger(chapter) && chapter >= 1) result[deckId] = chapter;
    }
    return result;
  } catch {
    return {};
  }
}

function readStored(): LastChapters {
  try {
    return parse(window.localStorage.getItem(LAST_CHAPTER_STORAGE_KEY));
  } catch {
    return {};
  }
}

let current: LastChapters | null = null;
const listeners = new Set<() => void>();

function read(): LastChapters {
  if (!current) current = readStored();
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** 덱에서 고른 챕터를 기억한다 (저장이 막힌 브라우저에서도 이번 방문 동안은 쓴다) */
export function saveLastChapter(deckId: string, chapter: number) {
  // 다른 탭이 저장한 덱 값을 덮어쓰지 않도록 저장된 값을 다시 읽어 합친다
  const next = { ...read(), ...readStored(), [deckId]: chapter };
  current = next;
  try {
    window.localStorage.setItem(LAST_CHAPTER_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // 사생활 보호 모드 등에서는 기억하지 못한다
  }
  for (const listener of listeners) listener();
}

/** 이 덱에서 마지막으로 고른 챕터 (없으면 null) */
export function useLastChapter(deckId: string | null | undefined): number | null {
  return useSyncExternalStore(
    subscribe,
    () => (deckId ? (read()[deckId] ?? null) : null),
    () => null,
  );
}
