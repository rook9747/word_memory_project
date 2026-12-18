// 화면 언어. constants.ts가 이 파일을 불러 쓰므로(순환 방지) 언어 목록도 여기에 둔다
import { JA } from "@/lib/i18n-ja";

export const LOCALES = [
  { code: "ko", label: "한국어" },
  { code: "ja", label: "日本語" },
] as const;
export type Locale = (typeof LOCALES)[number]["code"];
export const DEFAULT_LOCALE: Locale = "ko";
const LOCALE_STORAGE_KEY = "vocaquest-locale";

const DICTIONARIES: Partial<Record<Locale, Readonly<Record<string, string>>>> = { ja: JA };

export function isLocale(value: unknown): value is Locale {
  return LOCALES.some((item) => item.code === value);
}

/** 브라우저 언어 목록(선호 순)에서 처음 나오는 지원 언어. 없으면 기본 언어 (예: ["ja-JP", "en"] → ja) */
export function localeFromLanguages(languages: readonly string[]): Locale {
  for (const tag of languages) {
    const code = tag.toLowerCase().split("-")[0];
    if (isLocale(code)) return code;
  }
  return DEFAULT_LOCALE;
}

/** 이 브라우저에서 직접 고른 언어 (고른 적 없으면 null) */
export function getSavedLocale(): Locale | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return isLocale(saved) ? saved : null;
  } catch {
    return null;
  }
}

/** 고른 언어 → 없으면 브라우저 언어. 서버(첫 '불러오는 중' 화면)는 늘 기본 언어로 그린다 */
function readLocale(): Locale {
  if (typeof window === "undefined") return DEFAULT_LOCALE;
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
  return getSavedLocale() ?? localeFromLanguages(languages);
}

const current: Locale = readLocale();
if (typeof document !== "undefined") document.documentElement.lang = current;

export function getLocale(): Locale {
  return current;
}

/** 날짜·숫자 표시에 쓰는 언어 태그 */
export const INTL_LOCALE = current === "ja" ? "ja-JP" : "ko-KR";

/** 언어를 바꾸면 모든 문구를 새로 그리도록 새로고침한다 */
export function changeLocale(next: Locale) {
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
  } catch {
    return;
  }
  window.location.reload();
}

/** 한국어 문장을 키로 지금 언어의 문장을 돌려준다. {이름} 자리는 vars 값으로 채운다 */
export function t(text: string, vars?: Readonly<Record<string, unknown>>): string {
  let out = DICTIONARIES[current]?.[text] ?? text;
  if (vars) for (const [key, value] of Object.entries(vars)) out = out.replaceAll(`{${key}}`, String(value));
  return out;
}
