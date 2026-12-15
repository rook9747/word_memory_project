// 캐릭터 뽑기 계산 모음: 대표 캐릭터 읽기 · 모델 경로 · 상자 확률
import {
  CHARACTER_CLIPS,
  CHARACTER_MODEL_DIRS,
  CHARACTER_PREVIEW_DIR,
  ITEM_RARITIES,
  type ItemRarity,
  type ItemSlot,
} from "@/lib/constants";
import type { AvatarConfig, Box, Item } from "@/lib/types";

export type CharacterKind = keyof typeof CHARACTER_MODEL_DIRS;

/** asset_key 앞부분으로 종류를 나눈다: animal-* 동물, 나머지(character-*) 사람 */
export const characterKind = (key: string): CharacterKind => (key.startsWith("animal-") ? "animal" : "human");
export const modelUrl = (key: string) => `${CHARACTER_MODEL_DIRS[characterKind(key)]}/${key}.glb`;
export const previewUrl = (key: string) => `${CHARACTER_PREVIEW_DIR}/${key}.png`;
export const characterClips = (key: string) => CHARACTER_CLIPS[characterKind(key)];

/** avatar_config(JSON)에서 대표 캐릭터 · 배경 · 춤을 꺼낸다. 없는 칸은 null */
export function parseAvatarConfig(raw: unknown): AvatarConfig {
  const config = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const pick = (value: unknown) => (typeof value === "string" && value ? value : null);
  return { character: pick(config.character), background: pick(config.background), dance: pick(config.dance) };
}

/** 한 칸(캐릭터 · 배경 · 춤)의 아이템만 */
export const itemsOfSlot = (items: readonly Item[], slot: ItemSlot) => items.filter((item) => item.slot === slot);

/** 상자가 뽑는 칸: 묶음(pool_key) 아이템의 칸 */
export const boxSlot = (box: Box, items: readonly Item[]): ItemSlot =>
  items.find((item) => item.box_key === box.pool_key)?.slot ?? "character";

/** 판매 기간 안인지 (기간이 없으면 늘 판매) */
export function isOnSale(entity: { available_from: string | null; available_until: string | null }): boolean {
  const now = Date.now();
  return (
    (!entity.available_from || Date.parse(entity.available_from) <= now) &&
    (!entity.available_until || now < Date.parse(entity.available_until))
  );
}

/**
 * 상자에서 나올 수 있는 캐릭터, 아직 안 나온 캐릭터, 다음에 뽑을 때 등급별 확률(%).
 * DB 추첨(open_box)과 같은 비율: 같은 묶음(pool_key)에서 weight × 등급 배수, 배수 0인 등급은 안 나온다
 */
export function boxOdds(box: Box, items: readonly Item[], owned: ReadonlySet<string>) {
  const weightOf = (item: Item) => item.weight * (box.rarity_boost[item.rarity] ?? 1);
  const all = items.filter((item) => item.box_key === box.pool_key && isOnSale(item) && weightOf(item) > 0);
  const remaining = all.filter((item) => !owned.has(item.id));
  const total = remaining.reduce((sum, item) => sum + weightOf(item), 0);
  const odds = Object.fromEntries(
    ITEM_RARITIES.map((rarity) => {
      const weight = remaining.filter((item) => item.rarity === rarity).reduce((sum, item) => sum + weightOf(item), 0);
      return [rarity, total === 0 ? 0 : (weight / total) * 100];
    }),
  ) as Record<ItemRarity, number>;
  return { all, remaining, odds };
}

/** 목록 순서: 높은 등급 먼저 → 사람 → 동물 */
export function compareItems(a: Item, b: Item): number {
  return (
    ITEM_RARITIES.indexOf(b.rarity) - ITEM_RARITIES.indexOf(a.rarity) ||
    Number(characterKind(a.asset_key) === "animal") - Number(characterKind(b.asset_key) === "animal") ||
    a.asset_key.localeCompare(b.asset_key)
  );
}
