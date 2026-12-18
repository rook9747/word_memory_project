// 화면에서 Supabase를 직접 호출하는 함수 모음 (브라우저 클라이언트 사용)
import {
  ACHIEVEMENTS,
  DECK_DESCRIPTION_MAX,
  DECK_LISTING_MAX_CARDS,
  DECK_LISTING_MIN_CARDS,
  DECK_PRICE_MAX,
  INSERT_BATCH_SIZE,
  SUPABASE_PAGE_SIZE,
  type DeckSource,
  type ProfileIconKey,
} from "@/lib/constants";
import { formatNumber } from "@/lib/format";
import type { NextState } from "@/lib/fsrs";
import { createClient } from "@/lib/supabase/client";
import type {
  Achievement,
  AvatarConfigUpdate,
  Box,
  AdminGrant,
  AdminUser,
  AdminWalletEntry,
  BugReport,
  BuyDeckResult,
  CardRow,
  CardStateRow,
  DailyMission,
  Deck,
  DeckListing,
  DeckPreviewCard,
  Folder,
  Item,
  LeaderboardRow,
  MatchResult,
  OpenBoxResult,
  Profile,
  ShopDeck,
  SubmitBugReportResult,
  SubmitReviewResult,
  TestResult,
  TodayLog,
} from "@/lib/types";
import { t } from "@/lib/i18n";

type DbError = { message: string; code?: string } | null;

export class DataError extends Error {
  code?: string;
  constructor(error: { message: string; code?: string }) {
    super(error.message);
    this.code = error.code;
  }
}

function check(error: DbError) {
  if (error) throw new DataError(error);
}

// DB 함수(open_box · save_avatar · publish_deck · buy_deck)가 던지는 예외 문구 → 화면 문구
const DB_ERROR_MESSAGES: Record<string, string> = {
  "not enough coins": t("코인이 부족해요."),
  "not enough mileage": t("확정 상자 마일리지가 부족해요."),
  "mileage not allowed": t("이 상자는 마일리지로 열 수 없어요."),
  "box empty": t("이 상자에서 더 나올 아이템이 없어요."),
  "box unavailable": t("지금은 뽑을 수 없어요."),
  "item not owned": t("가지고 있지 않은 아이템이에요."),
  "character required": t("캐릭터가 있어야 열 수 있어요."),
  "deck not found": t("덱을 찾을 수 없어요."),
  "cloned deck": t("다른 사람에게서 받은 덱은 상점에 올릴 수 없어요."),
  "too few cards": t("카드가 {0}장 이상이어야 올릴 수 있어요.", { 0: DECK_LISTING_MIN_CARDS }),
  "too many cards": t("카드가 {0}장 이하여야 올릴 수 있어요.", { 0: formatNumber(DECK_LISTING_MAX_CARDS) }),
  "invalid price": t("가격은 0~{0}코인으로 정해 주세요.", { 0: DECK_PRICE_MAX }),
  "description too long": t("설명은 {0}자까지 쓸 수 있어요.", { 0: DECK_DESCRIPTION_MAX }),
  "listing not found": t("이 덱은 지금 팔지 않아요."),
  "own deck": t("내가 올린 덱은 살 수 없어요."),
  "already owned": t("이미 내 덱에 있어요."),
  "deck unavailable": t("지금은 받을 수 없는 덱이에요."),
  // updateNickname이 겹침 오류(23505)를 바꿔 던진다
  "nickname taken": t("이미 쓰는 닉네임이에요."),
  // 관리자 지급 (admin_grant)
  "insufficient balance": t("가진 코인 · XP보다 많이 회수할 수 없어요."),
  "user not found": t("사용자를 찾을 수 없어요."),
  "empty grant": t("코인이나 XP를 입력해 주세요."),
  "grant too large": t("한 번에 10만까지 지급할 수 있어요."),
  "invalid memo": t("사유를 입력해 주세요."),
  "too many users": t("한 번에 500명까지 지급할 수 있어요."),
  "report not found": t("제보를 찾을 수 없어요."),
};

/** 사용자에게 보여줄 오류 문구 */
export function toUserMessage(error: unknown, fallback = t("잠시 후 다시 시도해 주세요.")): string {
  if (error instanceof DataError && DB_ERROR_MESSAGES[error.message]) return DB_ERROR_MESSAGES[error.message];
  if (error instanceof DataError && error.code === "23505") return t("이미 있는 단어예요.");
  if (error instanceof Error && /fetch|network/i.test(error.message)) return t("인터넷 연결을 확인해 주세요.");
  return fallback;
}

/** PostgREST는 한 번에 최대 1,000행을 주므로 나눠서 모두 읽는다 */
async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: DbError }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += SUPABASE_PAGE_SIZE) {
    const { data, error } = await page(from, from + SUPABASE_PAGE_SIZE - 1);
    check(error);
    rows.push(...((data ?? []) as T[]));
    if (!data || data.length < SUPABASE_PAGE_SIZE) return rows;
  }
}

const supabase = () => createClient();

// ---------- 프로필 ----------
export async function loadProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase().from("profiles").select("*").eq("id", userId).maybeSingle();
  check(error);
  return data as Profile | null;
}

export type SettingsPatch = Partial<
  Pick<
    Profile,
    "desired_retention" | "daily_new_limit" | "daily_review_limit" | "learning_steps" | "tts_voice" | "tts_autoplay" | "locale"
  >
>;

export async function updateSettings(userId: string, patch: SettingsPatch) {
  const { error } = await supabase().from("profiles").update(patch).eq("id", userId);
  check(error);
}

/** 닉네임 바꾸기(앞뒤 공백을 뺀 값). 다른 사람이 쓰는 닉네임이면 'nickname taken' */
export async function updateNickname(userId: string, nickname: string) {
  const { error } = await supabase().from("profiles").update({ nickname }).eq("id", userId);
  if (error?.code === "23505") throw new DataError({ message: "nickname taken", code: error.code });
  check(error);
}

/** 2D 프로필 아이콘 바꾸기 */
export async function updateProfileIcon(userId: string, icon: ProfileIconKey) {
  const { error } = await supabase().from("profiles").update({ icon }).eq("id", userId);
  check(error);
}

// ---------- 폴더 ----------
export async function loadFolders(): Promise<Folder[]> {
  const { data, error } = await supabase().from("folders").select("*").order("created_at");
  check(error);
  return (data ?? []) as Folder[];
}

export async function createFolder(name: string): Promise<Folder> {
  const { data, error } = await supabase().from("folders").insert({ name: name.trim() }).select("*").single();
  check(error);
  return data as Folder;
}

export async function renameFolder(id: string, name: string) {
  const { error } = await supabase().from("folders").update({ name: name.trim() }).eq("id", id);
  check(error);
}

export async function deleteFolder(id: string) {
  const { error } = await supabase().from("folders").delete().eq("id", id);
  check(error);
}

// ---------- 덱 ----------
export async function loadDecks(): Promise<Deck[]> {
  const { data, error } = await supabase()
    .from("decks")
    .select("*")
    .order("position", { ascending: true })
    .order("created_at", { ascending: false });
  check(error);
  return (data ?? []) as Deck[];
}

/** 내 덱 순서 저장: deckIds 순서대로 위에서부터 (reorder_decks, 한 트랜잭션) */
export async function reorderDecks(deckIds: string[]) {
  const { error } = await supabase().rpc("reorder_decks", { p_deck_ids: deckIds });
  check(error);
}

export type DeckInput = { title: string; lang_front: string; lang_back: string; folder_id: string | null };

export async function createDeck(input: DeckInput, source: DeckSource = "manual"): Promise<Deck> {
  const { data, error } = await supabase()
    .from("decks")
    .insert({ ...input, title: input.title.trim(), source })
    .select("*")
    .single();
  check(error);
  return data as Deck;
}

export async function updateDeck(id: string, patch: Partial<DeckInput> & { source?: DeckSource }) {
  const { error } = await supabase()
    .from("decks")
    .update(patch.title ? { ...patch, title: patch.title.trim() } : patch)
    .eq("id", id);
  check(error);
}

/** 책갈피 저장 (null이면 해제). 같은 덱의 카드만 가리킬 수 있다 */
export async function setDeckBookmark(deckId: string, cardId: string | null) {
  const { error } = await supabase().from("decks").update({ bookmark_card_id: cardId }).eq("id", deckId);
  check(error);
}

export async function deleteDeck(id: string) {
  const { error } = await supabase().from("decks").delete().eq("id", id);
  check(error);
}

// ---------- 카드 ----------
const CARD_COLUMNS = "id, deck_id, front, back, example, note, position, chapter, created_at";

export async function loadCards(deckId?: string): Promise<CardRow[]> {
  return fetchAll<CardRow>((from, to) => {
    let query = supabase().from("cards").select(CARD_COLUMNS);
    if (deckId) query = query.eq("deck_id", deckId);
    return query.order("position").order("id").range(from, to);
  });
}

/** 개수 계산용 가벼운 목록 */
export type CardIndex = Pick<CardRow, "id" | "deck_id" | "position" | "chapter">;

export async function loadCardIndex(): Promise<CardIndex[]> {
  return fetchAll<CardIndex>((from, to) =>
    supabase().from("cards").select("id, deck_id, position, chapter").order("id").range(from, to),
  );
}

export type CardSearchResult = Pick<CardRow, "id" | "deck_id" | "front" | "back">;

/** 헤더 검색: 앞면이나 뒷면에 글자가 들어간 내 카드 (앞면에서 찾은 것 먼저, 최대 limit개) */
export async function searchCards(query: string, limit: number): Promise<CardSearchResult[]> {
  // %, _, \ 는 LIKE에서 특별한 뜻이 있어 글자 그대로 찾도록 막는다
  const pattern = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
  const columns = "id, deck_id, front, back";
  const [byFront, byBack] = await Promise.all([
    supabase().from("cards").select(columns).ilike("front", pattern).order("front").limit(limit),
    supabase().from("cards").select(columns).ilike("back", pattern).order("front").limit(limit),
  ]);
  check(byFront.error);
  check(byBack.error);
  const results = new Map<string, CardSearchResult>();
  for (const card of [...(byFront.data ?? []), ...(byBack.data ?? [])] as CardSearchResult[]) {
    if (results.size >= limit) break;
    results.set(card.id, card);
  }
  return [...results.values()];
}

export type CardInput = { front: string; back: string; example: string | null; note: string | null };

export async function addCard(deckId: string, card: CardInput, position: number): Promise<CardRow> {
  const { data, error } = await supabase()
    .from("cards")
    .insert({ deck_id: deckId, ...card, position })
    .select(CARD_COLUMNS)
    .single();
  check(error);
  return data as CardRow;
}

/** 일괄 저장. (deck_id, front)가 겹치면 건너뛰고 건너뛴 수를 돌려준다 */
export async function insertCards(
  deckId: string,
  cards: readonly CardInput[],
  startPosition: number,
  onProgress?: (done: number) => void,
): Promise<{ inserted: number; skipped: number }> {
  let inserted = 0;
  for (let i = 0; i < cards.length; i += INSERT_BATCH_SIZE) {
    const batch = cards.slice(i, i + INSERT_BATCH_SIZE).map((card, j) => ({
      deck_id: deckId,
      ...card,
      position: startPosition + i + j,
    }));
    const { data, error } = await supabase()
      .from("cards")
      .upsert(batch, { onConflict: "deck_id,front", ignoreDuplicates: true })
      .select("id");
    check(error);
    inserted += data?.length ?? 0;
    onProgress?.(Math.min(i + batch.length, cards.length));
  }
  return { inserted, skipped: cards.length - inserted };
}

/**
 * 이미 있는 카드의 뜻·예문·메모 갱신. 카드 id를 키로 덮어써서(지웠다 다시 만들지 않음)
 * 복습 일정(card_states)·별표·복습 기록(review_logs)이 그대로 남는다.
 */
export async function updateCards(
  deckId: string,
  cards: readonly (CardInput & { id: string })[],
  onProgress?: (done: number) => void,
): Promise<number> {
  let updated = 0;
  for (let i = 0; i < cards.length; i += INSERT_BATCH_SIZE) {
    const batch = cards
      .slice(i, i + INSERT_BATCH_SIZE)
      .map(({ id, front, back, example, note }) => ({ id, deck_id: deckId, front, back, example, note }));
    const { data, error } = await supabase().from("cards").upsert(batch, { onConflict: "id" }).select("id");
    check(error);
    updated += data?.length ?? 0;
    onProgress?.(Math.min(i + batch.length, cards.length));
  }
  return updated;
}

/**
 * 덱 전체를 카드 순서대로 size개씩 챕터로 다시 묶는다(null이면 챕터 해제). 챕터 수를 돌려준다.
 * 이후 새로 넣는 카드는 DB 트리거가 마지막 챕터부터 채운다.
 */
export async function setDeckChapters(deckId: string, size: number | null): Promise<number> {
  const { data, error } = await supabase().rpc("set_deck_chapters", { p_deck_id: deckId, p_size: size });
  check(error);
  return Number(data ?? 0);
}

export async function updateCard(id: string, card: CardInput): Promise<CardRow> {
  const { data, error } = await supabase().from("cards").update(card).eq("id", id).select(CARD_COLUMNS).single();
  check(error);
  return data as CardRow;
}

export async function deleteCard(id: string) {
  const { error } = await supabase().from("cards").delete().eq("id", id);
  check(error);
}

// ---------- 학습 상태·기록 ----------
export async function loadStates(): Promise<Map<string, CardStateRow>> {
  const rows = await fetchAll<CardStateRow>((from, to) =>
    supabase()
      .from("card_states")
      .select("card_id, due, stability, difficulty, scheduled_days, learning_steps, reps, lapses, state, last_review, starred")
      .order("card_id")
      .range(from, to),
  );
  return new Map(rows.map((row) => [row.card_id, row]));
}

export async function loadTodayLogs(today: string): Promise<TodayLog[]> {
  return fetchAll<TodayLog>((from, to) =>
    supabase().from("review_logs").select("state, deck_id").eq("review_date", today).order("id").range(from, to),
  );
}

/** 가장 최근에 복습한 덱. withSessions면 쓰기·받아쓰기 기록(study_sessions)과 비교해 더 최근 덱 */
export async function loadLastStudiedDeckId(options?: { withSessions?: boolean }): Promise<string | null> {
  const reviewQuery = supabase()
    .from("review_logs")
    .select("deck_id, reviewed_at")
    .not("deck_id", "is", null)
    .order("reviewed_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!options?.withSessions) {
    const { data, error } = await reviewQuery;
    check(error);
    return (data?.deck_id as string | undefined) ?? null;
  }

  const sessionQuery = supabase()
    .from("study_sessions")
    .select("deck_id, started_at, duration_s")
    .not("deck_id", "is", null)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const [review, session] = await Promise.all([reviewQuery, sessionQuery]);
  check(review.error);
  check(session.error);
  const reviewAt = review.data ? Date.parse(review.data.reviewed_at as string) : -Infinity;
  // 세션은 시작 시각 + 걸린 시간 = 끝낸 시각으로 비교한다
  const sessionAt = session.data
    ? Date.parse(session.data.started_at as string) + Number(session.data.duration_s) * 1000
    : -Infinity;
  const latest = sessionAt > reviewAt ? session.data : review.data;
  return (latest?.deck_id as string | undefined) ?? null;
}

export async function toggleStar(cardId: string): Promise<boolean> {
  const { data, error } = await supabase().rpc("toggle_star", { p_card_id: cardId });
  check(error);
  return Boolean(data);
}

export async function submitReview(args: {
  cardId: string;
  rating: number;
  mode: string;
  responseMs: number;
  nextState: NextState;
}): Promise<SubmitReviewResult> {
  const { data, error } = await supabase().rpc("submit_review", {
    p_card_id: args.cardId,
    p_rating: args.rating,
    p_mode: args.mode,
    p_response_ms: Math.round(args.responseMs),
    p_next_state: args.nextState,
  });
  check(error);
  return data as SubmitReviewResult;
}

/** 쓰기·받아쓰기를 끝까지 푼 세션 1행 저장 (중간에 나가면 저장하지 않는다) */
export async function saveStudySession(args: {
  deckId: string;
  mode: "write" | "spell";
  correct: number;
  total: number;
  durationS: number;
}): Promise<string> {
  const { data, error } = await supabase().rpc("save_study_session", {
    p_deck_id: args.deckId,
    p_mode: args.mode,
    p_correct: args.correct,
    p_total: args.total,
    p_duration_s: Math.round(args.durationS),
  });
  check(error);
  return data as string;
}

/** Match 한 판 저장: 기록 비교와 기록 경신 보상은 DB 함수가 한다 */
export async function saveMatchResult(args: { deckId: string; pairs: number; durationMs: number }): Promise<MatchResult> {
  const { data, error } = await supabase().rpc("save_match_result", {
    p_deck_id: args.deckId,
    p_pairs: args.pairs,
    p_duration_ms: Math.round(args.durationMs),
  });
  check(error);
  return data as MatchResult;
}

/** Test 한 번 저장: 보상 판단과 지급은 DB 함수가 한다 */
export async function saveTestResult(args: {
  deckId: string;
  correct: number;
  total: number;
  durationS: number;
}): Promise<TestResult> {
  const { data, error } = await supabase().rpc("save_test_result", {
    p_deck_id: args.deckId,
    p_correct: args.correct,
    p_total: args.total,
    p_duration_s: Math.round(args.durationS),
  });
  check(error);
  return data as TestResult;
}

// ---------- 캐릭터 뽑기 ----------

export type AvatarCatalog = { items: Item[]; boxes: Box[]; owned: ReadonlySet<string> };

/** 아이템(캐릭터 · 배경 · 춤) · 상자 전체와 내가 가진 아이템 id (수십 개라 한 번에 읽는다) */
export async function loadAvatarCatalog(): Promise<AvatarCatalog> {
  const [items, boxes, owned] = await Promise.all([
    supabase()
      .from("items")
      .select("id, slot, name, asset_key, rarity, weight, box_key, available_from, available_until")
      .order("asset_key"),
    supabase()
      .from("boxes")
      .select("key, name, price, tier, pool_key, rarity_boost, available_from, available_until")
      .order("sort_order"),
    supabase().from("user_items").select("item_id"),
  ]);
  check(items.error);
  check(boxes.error);
  check(owned.error);
  // 이름은 DB에 한국어로 있어 화면 언어로 바꿔 둔다
  return {
    items: ((items.data ?? []) as Item[]).map((item) => ({ ...item, name: t(item.name) })),
    boxes: ((boxes.data ?? []) as Box[]).map((box) => ({ ...box, name: t(box.name) })),
    owned: new Set((owned.data ?? []).map((row) => row.item_id as string)),
  };
}

/**
 * 캐릭터 뽑기: 첫 뽑기 무료 · 확정 상자(useMileage) · 잔액 · 추첨 · 코인 차감 · 마일리지 · 첫 캐릭터 대표 지정은
 * DB 함수가 한 번에 한다
 */
export async function openBox(boxKey: string, useMileage = false): Promise<OpenBoxResult> {
  const { data, error } = await supabase().rpc("open_box", { p_box_key: boxKey, p_use_mileage: useMileage });
  check(error);
  const result = data as OpenBoxResult;
  return { ...result, name: t(result.name) };
}

/** 꾸미기 저장: 보낸 칸만 바꾼다. 가진 아이템인지는 DB 함수가 확인한다 */
export async function saveAvatar(config: AvatarConfigUpdate): Promise<void> {
  const { error } = await supabase().rpc("save_avatar", { p_config: config });
  check(error);
}

// ---------- 덱 상점 ----------

/** 내가 상점에 올린 덱의 판매 정보 */
export async function loadMyListings(userId: string): Promise<DeckListing[]> {
  const { data, error } = await supabase().from("deck_listings").select("*").eq("user_id", userId);
  check(error);
  return (data ?? []) as DeckListing[];
}

/** 상점에 올리기 · 가격과 설명 고치기. 내 덱 · 받은 덱 아님 · 카드 수 · 가격 범위는 DB 함수가 확인한다 */
export async function publishDeck(deckId: string, price: number, description: string): Promise<DeckListing> {
  const { data, error } = await supabase().rpc("publish_deck", {
    p_deck_id: deckId,
    p_price: price,
    p_description: description,
  });
  check(error);
  return data as DeckListing;
}

/** 상점에서 내리기 (이미 산 사람의 덱은 그대로) */
export async function unpublishDeck(deckId: string) {
  const { error } = await supabase().rpc("unpublish_deck", { p_deck_id: deckId });
  check(error);
}

/** 상점 목록(최신순). 다른 사람 덱은 RLS로 막혀 있어 DB 함수로 읽는다 */
export async function loadShopDecks(): Promise<ShopDeck[]> {
  const { data, error } = await supabase().rpc("list_deck_listings");
  check(error);
  return (data ?? []) as ShopDeck[];
}

/** 사기 전 미리 보기: 앞쪽 카드 몇 장 */
export async function loadDeckPreview(listingId: string): Promise<DeckPreviewCard[]> {
  const { data, error } = await supabase().rpc("get_deck_preview", { p_listing_id: listingId });
  check(error);
  return (data ?? []) as DeckPreviewCard[];
}

// 화면이 늦게 본 상태(다른 탭에서 이미 받음 · 판매 중지 · 카드 수 바뀜)라 목록을 다시 읽어야 하는 사기 실패
const STALE_SHOP_ERRORS = new Set(["listing not found", "already owned", "deck unavailable", "own deck"]);

export function isStaleShopError(error: unknown): boolean {
  return error instanceof DataError && STALE_SHOP_ERRORS.has(error.message);
}

/** 사기: 코인 차감 · 판매자 지급 · 덱 복사를 DB 함수 한 번에 */
export async function buyDeck(listingId: string): Promise<BuyDeckResult> {
  const { data, error } = await supabase().rpc("buy_deck", { p_listing_id: listingId });
  check(error);
  return data as BuyDeckResult;
}

// ---------- 업적 · 칭호 ----------

/** 내 업적 전체와 진행도 (지난달 월간 순위 정산도 함께) */
export async function loadAchievements(): Promise<Achievement[]> {
  const { data, error } = await supabase().rpc("get_achievements");
  check(error);
  return (data ?? []) as Achievement[];
}

/** 업적 보상 받기: 달성 확인 · 코인 · XP 지급을 DB 함수 한 번에 (칭호는 받은 업적에서 생긴다) */
export async function claimAchievement(key: string): Promise<{ coin: number; xp: number; has_title: boolean }> {
  const { data, error } = await supabase().rpc("claim_achievement", { p_key: key });
  check(error);
  return data as { coin: number; xp: number; has_title: boolean };
}

/** 달성했지만 안 받은 업적을 모두 받기 (DB 함수 한 번에) */
export async function claimAllAchievements(): Promise<{ count: number; coin: number; xp: number; titles: string[] }> {
  const { data, error } = await supabase().rpc("claim_all_achievements");
  check(error);
  return data as { count: number; coin: number; xp: number; titles: string[] };
}

/** 가진 칭호 = 받은 업적 중 칭호가 있는 것 */
export async function loadOwnedTitles(userId: string): Promise<string[]> {
  const { data, error } = await supabase().from("achievement_claims").select("achievement_key").eq("user_id", userId);
  check(error);
  return (data ?? []).map((row) => row.achievement_key as string).filter((key) => ACHIEVEMENTS[key]?.title);
}

/** 칭호 달기 · 떼기 (null) */
export async function setTitle(key: string | null): Promise<void> {
  const { error } = await supabase().rpc("set_title", { p_key: key });
  check(error);
}

// ---------- 일일 미션 ----------

/** 오늘(서울) 내 미션 3개와 진행도. 고르기 · 세기는 DB 함수가 한다 */
export async function loadDailyMissions(): Promise<DailyMission[]> {
  const { data, error } = await supabase().rpc("get_daily_missions");
  check(error);
  return (data ?? []) as DailyMission[];
}

/** 미션 보상 받기: 달성 확인 · 코인 · XP 지급을 DB 함수 한 번에 */
export async function claimMission(key: string): Promise<{ coin: number; xp: number }> {
  const { data, error } = await supabase().rpc("claim_mission", { p_key: key });
  check(error);
  return data as { coin: number; xp: number };
}

// ---------- 오류 제보 · 관리자 ----------

/** 오류 제보 보내기: 저장 · 코인 지급을 DB 함수 한 번에 */
export async function submitBugReport(content: string, page: string): Promise<SubmitBugReportResult> {
  const { data, error } = await supabase().rpc("submit_bug_report", { p_content: content, p_page: page });
  check(error);
  return data as SubmitBugReportResult;
}

/** 관리자인지 (관리자 목록은 DB에만 있다) */
export async function checkIsAdmin(): Promise<boolean> {
  const { data, error } = await supabase().rpc("is_admin");
  check(error);
  return data === true;
}

/** 관리자 화면: 오류 제보 최신순 (관리자가 아니면 DB 함수가 거절) */
export async function loadBugReports(): Promise<BugReport[]> {
  const { data, error } = await supabase().rpc("list_bug_reports");
  check(error);
  return (data ?? []) as BugReport[];
}

/** 관리자 화면: 구글 가입자 목록 (관리자가 아니면 DB 함수가 거절) */
export async function loadAdminUsers(): Promise<AdminUser[]> {
  const { data, error } = await supabase().rpc("list_admin_users");
  check(error);
  return (data ?? []) as AdminUser[];
}

/** 관리자 화면: 코인 · XP 지급(음수면 회수)과 기록을 DB 함수 한 번에 */
export async function adminGrant(userId: string, coins: number, xp: number, memo: string): Promise<{ coins: number; xp: number }> {
  const { data, error } = await supabase().rpc("admin_grant", { p_user: userId, p_coins: coins, p_xp: xp, p_memo: memo });
  check(error);
  return data as { coins: number; xp: number };
}

/** 관리자 화면: 여러 명에게 같은 양을 한 번에 (한 명이라도 실패하면 전체 취소) */
export async function adminGrantMany(userIds: string[], coins: number, xp: number, memo: string): Promise<number> {
  const { data, error } = await supabase().rpc("admin_grant_many", { p_users: userIds, p_coins: coins, p_xp: xp, p_memo: memo });
  check(error);
  return (data as { count: number }).count;
}

/** 관리자 화면: 한 사용자의 코인 · XP 내역 최근 100건 */
export async function loadAdminWallet(userId: string): Promise<AdminWalletEntry[]> {
  const { data, error } = await supabase().rpc("list_admin_wallet", { p_user: userId });
  check(error);
  return (data ?? []) as AdminWalletEntry[];
}

/** 관리자 화면: 오류 제보 처리 완료 / 되돌리기. 바뀐 resolved_at을 돌려준다 */
export async function setBugReportResolved(id: string, resolved: boolean): Promise<string | null> {
  const { data, error } = await supabase().rpc("set_bug_report_resolved", { p_id: id, p_resolved: resolved });
  check(error);
  return (data as string | null) ?? null;
}

/** 관리자 화면: 지급 기록 최신순 */
export async function loadAdminGrants(): Promise<AdminGrant[]> {
  const { data, error } = await supabase().rpc("list_admin_grants");
  check(error);
  return (data ?? []) as AdminGrant[];
}

// ---------- XP 랭크 ----------

/** 순위표: 위 50명 + 50위 밖이면 나. 다른 사람 프로필은 RLS로 막혀 있어 DB 함수로 읽는다 */
export async function loadLeaderboard(): Promise<LeaderboardRow[]> {
  const { data, error } = await supabase().rpc("get_xp_leaderboard");
  check(error);
  return (data ?? []) as LeaderboardRow[];
}

/** 전체 순위 '더보기': offset 다음 순위부터 limit명 */
export async function loadLeaderboardPage(offset: number, limit: number): Promise<LeaderboardRow[]> {
  const { data, error } = await supabase().rpc("get_xp_leaderboard_page", { p_offset: offset, p_limit: limit });
  check(error);
  return (data ?? []) as LeaderboardRow[];
}

/** 이번 달(서울) 얻은 XP 순위표: 전체 순위표와 같은 모양 */
export async function loadMonthlyLeaderboard(): Promise<LeaderboardRow[]> {
  const { data, error } = await supabase().rpc("get_monthly_leaderboard");
  check(error);
  return (data ?? []) as LeaderboardRow[];
}
