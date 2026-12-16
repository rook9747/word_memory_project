import { formatNumber } from "@/lib/format";

export const ADMIN_DATE_FORMAT = new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Seoul" });

/** 지급 수량: +1,000 / −500 */
export function signedNumber(value: number): string {
  return value > 0 ? `+${formatNumber(value)}` : `−${formatNumber(Math.abs(value))}`;
}
