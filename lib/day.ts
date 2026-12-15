import { APP_TIMEZONE } from "@/lib/constants";

const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Asia/Seoul 기준 날짜 문자열 (YYYY-MM-DD). DB의 review_date·last_study_date와 같은 기준 */
export function seoulDate(date: Date = new Date()): string {
  return dateFormatter.format(date);
}

/** YYYY-MM-DD 문자열에 일수를 더한다 */
export function addDays(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  return utc.toISOString().slice(0, 10);
}

/** 마지막 학습일이 어제보다 오래됐으면 스트릭은 끊긴 것으로 보여준다 */
export function displayStreak(streak: number, lastStudyDate: string | null, now: Date = new Date()): number {
  if (!lastStudyDate) return 0;
  const today = seoulDate(now);
  return lastStudyDate === today || lastStudyDate === addDays(today, -1) ? streak : 0;
}
