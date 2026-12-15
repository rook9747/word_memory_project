"use client";

import { useSyncExternalStore } from "react";
import { SOUND_EFFECTS_STORAGE_KEY, SOUND_VOLUME_RANGE, SOUND_VOLUME_STORAGE_KEY } from "@/lib/constants";

// 효과음 켜기 · 끄기와 크기: 계정이 아니라 이 기기에만 기억한다
function localSetting<T>(key: string, initial: T, parse: (raw: string | null) => T, format: (value: T) => string) {
  let current: { value: T } | null = null;
  const listeners = new Set<() => void>();

  function read(): T {
    if (current === null) {
      try {
        current = { value: parse(window.localStorage.getItem(key)) };
      } catch {
        current = { value: initial };
      }
    }
    return current.value;
  }

  function emit() {
    for (const listener of listeners) listener();
  }

  // 다른 탭에서 바꾼 설정도 따라간다
  function onStorage(event: StorageEvent) {
    if (event.key !== null && event.key !== key) return;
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

  /** 기기에 저장한다 (저장이 막힌 브라우저에서도 이번 방문 동안은 쓴다) */
  function save(value: T) {
    current = { value };
    try {
      window.localStorage.setItem(key, format(value));
    } catch {
      // 사생활 보호 모드 등에서는 기억하지 못한다
    }
    emit();
  }

  function useValue(): T {
    return useSyncExternalStore(subscribe, read, () => initial);
  }

  return { save, useValue };
}

function parseVolume(raw: string | null) {
  const value = Number(raw);
  if (raw === null || !Number.isFinite(value)) return SOUND_VOLUME_RANGE.initial;
  return Math.min(Math.max(Math.round(value), SOUND_VOLUME_RANGE.min), SOUND_VOLUME_RANGE.max);
}

// 처음에는 켜짐
const enabled = localSetting(SOUND_EFFECTS_STORAGE_KEY, true, (raw) => raw !== "off", (on) => (on ? "on" : "off"));
const volume = localSetting<number>(SOUND_VOLUME_STORAGE_KEY, SOUND_VOLUME_RANGE.initial, parseVolume, String);

export const saveSoundEffects = enabled.save;
export const useSoundEffects = enabled.useValue;
/** 효과음 크기(%) */
export const saveSoundVolume = volume.save;
export const useSoundVolume = volume.useValue;
