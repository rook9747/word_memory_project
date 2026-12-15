import { cn } from "cn";
import { formatNumber } from "@/lib/format";

/** 덱 카드 상태 배지 (내 덱 화면 · 홈 공통): 카드 없음 / 복습 대기 N장 / 오늘 완료 */
export function DeckStatusBadge({ cardCount, waiting }: { cardCount: number; waiting: number }) {
  const badge =
    cardCount === 0
      ? { text: "카드 없음", className: "bg-surface-subtle text-ink-muted" }
      : waiting > 0
        ? { text: `복습 대기 ${formatNumber(waiting)}장`, className: "bg-primary-soft text-primary" }
        : { text: "오늘 완료", className: "bg-success-soft text-success-ink" };

  return (
    <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold tabular-nums", badge.className)}>{badge.text}</span>
  );
}
