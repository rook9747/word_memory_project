import { t } from "@/lib/i18n";
// Match(짝맞추기 타임어택): 카드 고르기 · 타일 만들기 · 짝 판정

export type MatchCard = { id: string; front: string; back: string };

export type MatchSide = "front" | "back";

export type MatchTile = {
  /** 타일 고유 키 (카드 id + 면) */
  key: string;
  cardId: string;
  side: MatchSide;
  text: string;
};

/** 화면에서 같은 글자로 보이는지 비교할 값 */
function textKey(text: string): string {
  return text.replace(/\s+/g, " ").trim().toLowerCase();
}

/**
 * 앞에서부터 pairs장을 고른다. 단어나 뜻이 이미 고른 카드와 같으면 건너뛴다
 * (같은 글자 타일이 두 개 생기면 어느 쪽이 짝인지 알 수 없어서).
 */
export function pickMatchCards<C extends MatchCard>(cards: readonly C[], pairs: number): C[] {
  const fronts = new Set<string>();
  const backs = new Set<string>();
  const picked: C[] = [];
  for (const card of cards) {
    if (picked.length >= pairs) break;
    const front = textKey(card.front);
    const back = textKey(card.back);
    if (!front || !back || fronts.has(front) || backs.has(back)) continue;
    fronts.add(front);
    backs.add(back);
    picked.push(card);
  }
  return picked;
}

/** 단어 타일과 뜻 타일을 한데 섞는다 (random을 받아 테스트할 수 있게) */
export function buildMatchTiles(cards: readonly MatchCard[], random: () => number = Math.random): MatchTile[] {
  const tiles = cards.flatMap((card): MatchTile[] => [
    { key: `${card.id}:front`, cardId: card.id, side: "front", text: card.front },
    { key: `${card.id}:back`, cardId: card.id, side: "back", text: card.back },
  ]);
  for (let i = tiles.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  return tiles;
}

/** 같은 카드의 단어와 뜻이면 짝 */
export function isMatchPair(a: MatchTile, b: MatchTile): boolean {
  return a.cardId === b.cardId && a.side !== b.side;
}

/** 걸린 시간 표시 (0.1초 단위) */
export function formatMatchTime(ms: number): string {
  return t("{0}초", { 0: (Math.max(0, ms) / 1000).toFixed(1) });
}
