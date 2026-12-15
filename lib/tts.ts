import { LANGUAGES } from "@/lib/constants";

export function isTtsSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance !== "undefined"
  );
}

/** 덱 언어 코드(en) → 음성 언어 태그(en-US) */
export function ttsLang(code: string): string {
  return LANGUAGES.find((lang) => lang.code === code)?.tts ?? code;
}

/** 설정에서 고른 음성이 덱 언어와 맞으면 그 음성을, 아니면 그 언어의 기본 음성을 고른다 */
export function pickVoice(
  voices: readonly SpeechSynthesisVoice[],
  langCode: string,
  preferredURI: string | null,
): SpeechSynthesisVoice | null {
  const prefix = langCode.toLowerCase().split("-")[0];
  const matches = voices.filter((voice) => voice.lang.toLowerCase().replace("_", "-").startsWith(prefix));
  if (preferredURI) {
    const preferred = matches.find((voice) => voice.voiceURI === preferredURI);
    if (preferred) return preferred;
  }
  return matches.find((voice) => voice.default) ?? matches[0] ?? null;
}

export type SpeakOptions = {
  /** 재생 속도 (기본 1) */
  rate?: number;
  onStart?: () => void;
  /** 재생 실패 (앞 발음을 끊어서 난 오류는 알리지 않는다) */
  onError?: () => void;
};

export function speak(text: string, langCode: string, voice: SpeechSynthesisVoice | null, options: SpeakOptions = {}) {
  if (!isTtsSupported() || !text.trim()) {
    options.onError?.();
    return;
  }
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = voice?.lang ?? ttsLang(langCode);
  if (voice) utterance.voice = voice;
  if (options.rate) utterance.rate = options.rate;
  utterance.onstart = () => options.onStart?.();
  utterance.onerror = (event) => {
    if (event.error !== "interrupted" && event.error !== "canceled") options.onError?.();
  };
  synth.speak(utterance);
}
