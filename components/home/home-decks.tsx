import { cn } from "cn";
import Link from "next/link";
import { DeckStatusBadge } from "@/components/deck/deck-status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import type { DeckOverview } from "@/hooks/use-study-overview";
import { HOME_DECK_COUNT } from "@/lib/constants";
import { deckLanguages, formatNumber } from "@/lib/format";
import type { Deck } from "@/lib/types";
import { t } from "@/lib/i18n";

/** 시안 모양의 덱 카드. 누르면 덱 화면(학습 모드 고르기)으로 간다. 막대는 숙련 카드 비율 */
function HomeDeckCard({ deck, overview }: { deck: Deck; overview: DeckOverview | undefined }) {
  const cardCount = overview?.cardCount ?? 0;
  const waiting = overview?.queue.total ?? 0;
  const mastered = overview?.mastered ?? 0;
  const retention = overview?.retention ?? null;
  const doneToday = cardCount > 0 && waiting === 0;

  return (
    <Link
      href={`/decks/${deck.id}`}
      className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface p-5 transition-colors outline-none hover:border-primary focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <DeckStatusBadge cardCount={cardCount} waiting={waiting} />
          <span className="text-xs font-medium text-ink-subtle">{deckLanguages(deck.lang_front, deck.lang_back)}</span>
        </div>
        <h3 className="mt-1 text-base font-extrabold text-ink">{deck.title}</h3>
        <p className="text-xs text-ink-muted tabular-nums">
          {t("총 {0}단어 · 기억 유지율 {1}", { 0: formatNumber(cardCount), 1: retention === null ? "—" : `${Math.round(retention * 100)}%` })}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle" aria-hidden>
          {mastered > 0 && (
            <div
              className={cn("h-full rounded-full", doneToday ? "bg-success" : "bg-primary")}
              style={{ width: `${(mastered / cardCount) * 100}%` }}
            />
          )}
        </div>
        <div className="flex items-center justify-between pt-1">
          <span className="text-xs font-semibold text-ink-muted tabular-nums">
            {t("숙련 {0} / {1}", { 0: formatNumber(mastered), 1: formatNumber(cardCount) })}
          </span>
          <span className="text-xs font-bold text-primary">{t("학습하기 →")}</span>
        </div>
      </div>
    </Link>
  );
}

/** 홈 '내 단어 덱': 내 덱 순서대로 앞의 몇 개. 덱이 없으면 위쪽 카드에 '덱 만들기'가 있어 숨긴다 */
export function HomeDecks({
  decks,
  byDeck,
  onImport,
}: {
  decks: Deck[];
  byDeck: ReadonlyMap<string, DeckOverview>;
  /** 헤더 '덱 가져오기'와 같은 새 덱 창을 연다 */
  onImport: () => void;
}) {
  if (decks.length === 0) return null;
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold text-ink">{t("내 단어 덱")}</h2>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="font-semibold text-ink-muted hover:text-ink"
            onClick={onImport}
          >
            {t("엑셀/CSV 복붙 가져오기")}
          </Button>
          <Link href="/decks" className={buttonVariants({ variant: "link", size: "sm", className: "px-2 font-bold" })}>
            {t("전체 보기")}
          </Link>
        </div>
      </div>
      <div className="grid items-stretch gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {decks.slice(0, HOME_DECK_COUNT).map((deck) => (
          <HomeDeckCard key={deck.id} deck={deck} overview={byDeck.get(deck.id)} />
        ))}
      </div>
    </section>
  );
}
