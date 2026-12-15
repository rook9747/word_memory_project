import { LANGUAGES } from "@/lib/constants";

const numberFormat = new Intl.NumberFormat("ko-KR");

export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

export function languageLabel(code: string): string {
  return LANGUAGES.find((lang) => lang.code === code)?.label ?? code.toUpperCase();
}

export function deckLanguages(langFront: string, langBack: string): string {
  return `${languageLabel(langFront)} · ${languageLabel(langBack)}`;
}
