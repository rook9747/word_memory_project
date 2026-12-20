"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_THEME, THEME_DARK_CLASS, THEME_STORAGE_KEY, THEMES, type Theme } from "@/lib/constants";

// 화면 테마: 계정이 아니라 이 기기에만 기억한다. 첫 화면의 색은 layout의 인라인 스크립트가 칠하기 전에 정한다
const DARK_QUERY = "(prefers-color-scheme: dark)";
const listeners = new Set<() => void>();
let current: Theme | null = null;

function readTheme(): Theme {
  if (current === null) {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      current = THEMES.find((theme) => theme === saved) ?? DEFAULT_THEME;
    } catch {
      current = DEFAULT_THEME;
    }
  }
  return current;
}

function readDark(): boolean {
  const theme = readTheme();
  return theme === "system" ? window.matchMedia(DARK_QUERY).matches : theme === "dark";
}

function apply() {
  document.documentElement.classList.toggle(THEME_DARK_CLASS, readDark());
  for (const listener of listeners) listener();
}

if (typeof window !== "undefined") {
  // 기기 테마가 바뀌거나 다른 탭에서 설정을 바꾸면 바로 따라간다
  window.matchMedia(DARK_QUERY).addEventListener("change", apply);
  window.addEventListener("storage", (event) => {
    if (event.key !== null && event.key !== THEME_STORAGE_KEY) return;
    current = null;
    apply();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** 테마를 바로 바꾸고 이 기기에 저장한다 (저장이 막힌 브라우저에서도 이번 방문 동안은 쓴다) */
export function saveTheme(theme: Theme) {
  current = theme;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // 사생활 보호 모드 등에서는 기억하지 못한다
  }
  apply();
}

/** 고른 테마 (시스템 · 라이트 · 다크) */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, readTheme, () => DEFAULT_THEME);
}

/** 지금 화면이 다크인지 */
export function useIsDark(): boolean {
  return useSyncExternalStore(subscribe, readDark, () => false);
}
