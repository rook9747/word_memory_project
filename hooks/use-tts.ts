"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { TTS_VOICES_WAIT_MS } from "@/lib/constants";
import { isTtsSupported, pickVoice, type SpeakOptions, speak } from "@/lib/tts";

/**
 * 음성 목록은 늦게 채워지므로 voiceschanged 이벤트로 다시 읽는다. 미지원 브라우저면 supported=false.
 * voicesReady: 목록을 받았거나 기다릴 만큼 기다림 (그 뒤에도 비어 있으면 음성 없음)
 */
const NO_VOICES: SpeechSynthesisVoice[] = [];
let cachedVoices: SpeechSynthesisVoice[] = NO_VOICES;

// 음성 목록을 바깥 저장소처럼 읽는다: 목록이 바뀔 때만 새 배열을 돌려줘 화면이 필요할 때만 다시 그려지게
function subscribeVoices(onChange: () => void) {
  if (!isTtsSupported()) return () => {};
  window.speechSynthesis.addEventListener("voiceschanged", onChange);
  return () => window.speechSynthesis.removeEventListener("voiceschanged", onChange);
}
function readVoices(): SpeechSynthesisVoice[] {
  if (!isTtsSupported()) return NO_VOICES;
  const list = window.speechSynthesis.getVoices();
  const same = list.length === cachedVoices.length && list.every((voice, index) => voice === cachedVoices[index]);
  if (!same) cachedVoices = list;
  return cachedVoices;
}
const noSubscribe = () => () => {};

export function useTts() {
  const { profile } = useAuth();
  const supported = useSyncExternalStore(noSubscribe, isTtsSupported, () => false);
  const voices = useSyncExternalStore(subscribeVoices, readVoices, () => NO_VOICES);
  const [waited, setWaited] = useState(false);
  // 지원하지 않으면 기다릴 것이 없고, 목록이 늦게 오면 일정 시간 뒤 '음성 없음'으로 본다
  const voicesReady = !supported || voices.length > 0 || waited;

  useEffect(() => {
    if (!isTtsSupported()) return;
    const timer = window.setTimeout(() => setWaited(true), TTS_VOICES_WAIT_MS);
    return () => {
      window.clearTimeout(timer);
      window.speechSynthesis.cancel();
    };
  }, []);

  const preferred = profile?.tts_voice ?? null;
  const voiceFor = useCallback((langCode: string) => pickVoice(voices, langCode, preferred), [voices, preferred]);
  const say = useCallback(
    (text: string, langCode: string, options?: SpeakOptions) => speak(text, langCode, voiceFor(langCode), options),
    [voiceFor],
  );

  // 학습 화면의 단어 자동 발음 (설정에서 끌 수 있음)
  const autoplay = profile?.tts_autoplay ?? true;

  return { supported, voices, voicesReady, voiceFor, say, autoplay };
}
