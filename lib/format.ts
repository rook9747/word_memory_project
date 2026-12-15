import { LANGUAGES } from "@/lib/constants";

const numberFormat = new Intl.NumberFormat("ko-KR");

export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

const compactFormat = new Intl.NumberFormat("ko-KR", { notation: "compact", maximumFractionDigits: 1 });

/** from 이상이면 '1.2만'처럼 줄인다 */
export function formatCompact(value: number, from: number): string {
  return value >= from ? compactFormat.format(value) : numberFormat.format(value);
}

export function languageLabel(code: string): string {
  return LANGUAGES.find((lang) => lang.code === code)?.label ?? code.toUpperCase();
}

export function deckLanguages(langFront: string, langBack: string): string {
  return `${languageLabel(langFront)} · ${languageLabel(langBack)}`;
}
