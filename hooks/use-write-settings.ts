"use client";

import { useSyncExternalStore } from "react";
import {
  WRITE_CUSTOM_COUNT_MAX,
  WRITE_CUSTOM_COUNT_MIN,
  WRITE_DEFAULT_SETTINGS,
  WRITE_MODES,
  WRITE_ORDERS,
  WRITE_SCOPES,
  WRITE_SETTINGS_STORAGE_KEY,
  type WriteMode,
  type WriteOrder,
  type WriteScope,
} from "@/lib/constants";

/** 쓰기·받아쓰기 설정 (기기에 기억) */
export type WriteSettings = {
  mode: WriteMode;
  scope: WriteScope;
  count: number | null;
  order: WriteOrder;
  followTyping: boolean;
};

const DEFAULTS: WriteSettings = { mode: "write", ...WRITE_DEFAULT_SETTINGS };

function oneOf<T>(list: readonly T[], value: unknown, fallback: T): T {
  return list.includes(value as T) ? (value as T) : fallback;
}

/** 문제 수: null(전체) 또는 직접 입력 범위 안의 정수 */
function isQuestionCount(value: unknown): value is number | null {
  return (
    value === null ||
    (typeof value === "number" &&
      Number.isInteger(value) &&
      value >= WRITE_CUSTOM_COUNT_MIN &&
      value <= WRITE_CUSTOM_COUNT_MAX)
  );
}

/** 저장 값이 깨졌거나 없는 항목은 기본값으로 */
function parse(raw: string | null): WriteSettings {
  if (!raw) return DEFAULTS;
  try {
    const data = JSON.parse(raw) as Partial<Record<keyof WriteSettings, unknown>>;
    return {
      mode: oneOf(WRITE_MODES, data.mode, DEFAULTS.mode),
      scope: oneOf(WRITE_SCOPES, data.scope, DEFAULTS.scope),
      count: isQuestionCount(data.count) ? data.count : DEFAULTS.count,
      order: oneOf(WRITE_ORDERS, data.order, DEFAULTS.order),
      followTyping: typeof data.followTyping === "boolean" ? data.followTyping : DEFAULTS.followTyping,
    };
  } catch {
    return DEFAULTS;
  }
}

let current: WriteSettings | null = null;
const listeners = new Set<() => void>();

function read(): WriteSettings {
  if (current) return current;
  try {
    current = parse(window.localStorage.getItem(WRITE_SETTINGS_STORAGE_KEY));
  } catch {
    current = DEFAULTS;
  }
  return current;
}

function emit() {
  for (const listener of listeners) listener();
}

// 다른 탭에서 바꾼 설정도 따라간다
function onStorage(event: StorageEvent) {
  if (event.key !== null && event.key !== WRITE_SETTINGS_STORAGE_KEY) return;
  current = null;
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

/** 설정 일부를 바꾸고 기기에 저장한다 (저장이 막힌 브라우저에서도 이번 방문 동안은 쓴다) */
export function saveWriteSettings(patch: Partial<WriteSettings>) {
  const next = { ...read(), ...patch };
  current = next;
  try {
    window.localStorage.setItem(WRITE_SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // 사생활 보호 모드 등에서는 기억하지 못한다
  }
  emit();
}

export function useWriteSettings(): WriteSettings {
  return useSyncExternalStore(subscribe, read, () => DEFAULTS);
}
