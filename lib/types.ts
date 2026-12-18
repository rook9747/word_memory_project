import type { BoxTier, DeckSource, ItemRarity, ItemSlot, ProfileIconKey, StudyMode } from "@/lib/constants";
import type { Locale } from "@/lib/i18n";

export type Profile = {
  id: string;
  nickname: string;
  avatar_config: Record<string, unknown>;
  xp: number;
  coins: number;
  streak: number;
  last_study_date: string | null;
  desired_retention: number;
  daily_new_limit: number;
  daily_review_limit: number;
  learning_steps: string[];
  tts_voice: string | null;
  /** 간격 반복학습·플래시카드에서 단어가 나올 때 자동 발음 */
  tts_autoplay: boolean;
  /** 단 칭호 (업적 키, null = 없음). set_title로만 바꾼다 */
  title_key: string | null;
  age_confirmed_at: string | null;
  /** 확정 상자 마일리지 (open_box만 바꾼다) */
  box_mileage: number;
  /** 2D 프로필 아이콘 */
  icon: ProfileIconKey;
  /** 화면 언어 (null = 고른 적 없음, 기기의 브라우저 언어를 따름) */
  locale: Locale | null;
  created_at: string;
};

/** 꾸미기(profiles.avatar_config): 값은 가진 아이템의 items.asset_key. 배경이 null이면 기본 배경, 춤이 null이면 대기 동작 */
export type AvatarConfig = { character: string | null; background: string | null; dance: string | null };
/** save_avatar로 바꿀 칸만 보낸다. 배경 null은 기본 배경으로, 춤 null은 춤 없음으로 */
export type AvatarConfigUpdate = { character?: string; background?: string | null; dance?: string | null };

export type Item = {
  id: string;
  slot: ItemSlot;
  name: string;
  asset_key: string;
  rarity: ItemRarity;
  weight: number;
  box_key: string | null;
  available_from: string | null;
  available_until: string | null;
};

export type Box = {
  key: string;
  name: string;
  price: number;
  tier: BoxTier;
  /** 이 상자가 뽑는 아이템 묶음 (items.box_key) */
  pool_key: string;
  /** 등급별 배수: 뽑힐 비율 = items.weight × 배수 (0이면 안 나옴) */
  rarity_boost: Partial<Record<ItemRarity, number>>;
  available_from: string | null;
  available_until: string | null;
};

export type OpenBoxResult = {
  item_id: string;
  slot: ItemSlot;
  name: string;
  asset_key: string;
  rarity: ItemRarity;
  /** 이번에 낸 코인 (첫 뽑기 · 확정 상자는 0) */
  price: number;
  coins: number;
  /** 뽑은 뒤 확정 상자 마일리지 */
  mileage: number;
  /** 대표 캐릭터가 없어서 이 캐릭터로 정했는지 (배경은 늘 false) */
  equipped: boolean;
};

export type Folder = {
  id: string;
  owner_id: string;
  name: string;
  created_at: string;
};

export type Deck = {
  id: string;
  owner_id: string;
  folder_id: string | null;
  title: string;
  lang_front: string;
  lang_back: string;
  share_code: string | null;
  source: DeckSource;
  /** 챕터 묶음 크기 (null = 묶지 않음). set_deck_chapters로만 바꾼다 */
  chapter_size: number | null;
  /** 책갈피: 여기까지 봤다고 표시한 카드 (null = 없음, 같은 덱 카드만) */
  bookmark_card_id: string | null;
  /** 내 덱 목록 순서 (작을수록 위, 같으면 최근에 만든 덱이 위). reorder_decks로만 바꾼다 */
  position: number;
  created_at: string;
  updated_at: string;
};

/** 덱 상점에 올린 덱 (deck_listings). 쓰기는 publish_deck · unpublish_deck으로만 */
export type DeckListing = {
  id: string;
  deck_id: string;
  /** 판매자 */
  user_id: string;
  price: number;
  description: string;
  sales_count: number;
  created_at: string;
  updated_at: string;
};

/** 덱 상점 목록 한 줄 (list_deck_listings) */
export type ShopDeck = {
  /** 판매 id (deck_listings.id) */
  id: string;
  deck_id: string;
  title: string;
  lang_front: string;
  lang_back: string;
  card_count: number;
  /** 판매자 닉네임 ('' = 없음) */
  seller_name: string;
  /** 판매자가 단 칭호 (업적 키, null = 없음) */
  seller_title: string | null;
  price: number;
  description: string;
  sales_count: number;
  created_at: string;
  /** 내가 올린 덱 */
  mine: boolean;
  /** 산 적 있음 (복사본을 지웠으면 다시 무료로 받는다) */
  purchased: boolean;
  /** 내 덱에 있는 복사본 (null = 없음) */
  owned_deck_id: string | null;
  /** 이 덱으로 번 코인 (내가 올린 덱만, 아니면 0) */
  earned: number;
};

export type DeckPreviewCard = { front: string; back: string };

/** XP 순위표 한 줄 (get_xp_leaderboard) */
export type LeaderboardRow = {
  /** 같은 XP면 같은 순위 */
  rank: number;
  /** '' = 닉네임 없음 */
  nickname: string;
  xp: number;
  /** 2D 프로필 아이콘 */
  icon: ProfileIconKey;
  /** 대표 캐릭터 asset_key (null = 없음) */
  character_key: string | null;
  /** 배경 asset_key (null = 기본 배경) */
  background_key: string | null;
  /** 춤 asset_key (null = 대기 동작) */
  dance_key: string | null;
  /** 단 칭호 (업적 키, null = 없음) */
  title_key: string | null;
  is_me: boolean;
  /** XP가 1 이상인 전체 인원 */
  total: number;
};

/** buy_deck 결과 */
/** 관리자 화면 사용자 한 줄 (list_admin_users, 구글 가입자만) */
export type AdminUser = {
  id: string;
  email: string;
  /** 구글 이름 */
  name: string;
  nickname: string;
  icon: string | null;
  title_key: string | null;
  coins: number;
  xp: number;
  streak: number;
  deck_count: number;
  created_at: string;
  last_sign_in_at: string | null;
};

/** 관리자 사용자 내역 한 줄 (list_admin_wallet) */
export type AdminWalletEntry = {
  id: number;
  amount: number;
  currency: "coin" | "xp";
  reason: string;
  created_at: string;
};

/** 관리자 지급 기록 한 줄 (list_admin_grants) */
export type AdminGrant = {
  id: string;
  admin_nickname: string;
  target_nickname: string;
  target_email: string;
  coins: number;
  xp: number;
  memo: string;
  created_at: string;
};

/** 관리자 화면 오류 제보 한 줄 (list_bug_reports) */
export type BugReport = {
  id: string;
  content: string;
  /** 보낸 화면 주소 */
  page: string;
  created_at: string;
  /** 보낸 사람 닉네임 (없으면 '') */
  nickname: string;
  /** 게스트(구글 로그인 전)가 보냈는지 */
  is_anonymous: boolean;
  /** 관리자가 처리 완료로 표시한 때 (아직이면 null) */
  resolved_at: string | null;
};

/** 업적 한 줄 (get_achievements) */
export type Achievement = {
  key: string;
  target: number;
  coin: number;
  xp: number;
  /** 받으면 칭호도 생기는지 */
  has_title: boolean;
  /** 지금까지 (target까지) */
  progress: number;
  claimed: boolean;
};

/** 오늘의 미션 한 줄 (get_daily_missions) */
export type DailyMission = {
  key: string;
  mode: string;
  target: number;
  coin: number;
  xp: number;
  /** 오늘 한 횟수 (target까지) */
  progress: number;
  /** 보상을 받았는지 */
  claimed: boolean;
};

/** 오류 제보 보내기 결과 (submit_bug_report) */
export type SubmitBugReportResult = {
  id: string;
  /** 받은 코인 */
  reward: number;
  /** 받은 뒤 코인 */
  coins: number;
};

export type BuyDeckResult = {
  /** 내 덱에 새로 생긴 복사본 */
  deck_id: string;
  /** 실제로 낸 코인 (다시 받기는 0) */
  price: number;
  /** 사고 난 뒤 코인 */
  coins: number;
  redownload: boolean;
};

export type CardRow = {
  id: string;
  deck_id: string;
  front: string;
  back: string;
  example: string | null;
  note: string | null;
  position: number;
  /** 챕터 번호 (null = 묶지 않음) */
  chapter: number | null;
  created_at: string;
};

/** card_states 행 (ts-fsrs Card와 1:1 + starred) */
export type CardStateRow = {
  card_id: string;
  due: string;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;
  last_review: string | null;
  starred: boolean;
};

export type TodayLog = {
  state: number;
  deck_id: string | null;
};

export type SubmitReviewResult = {
  was_due: boolean;
  rewarded: boolean;
  coins: number;
  xp: number;
  skip_reason: "not_due" | "too_fast" | "card_daily_cap" | "daily_cap" | null;
  streak: number;
  /** 이번 복습으로 일일 목표를 채워 받은 보상 (아니면 0) */
  goal_coins: number;
  goal_xp: number;
};

/** save_match_result 결과. 보상을 받았으면 skip_reason은 null */
export type MatchResult = {
  is_record: boolean;
  previous_best_ms: number | null;
  /** 이 덱의 최고 기록 (연습 판이면 null) */
  best_ms: number | null;
  coins: number;
  xp: number;
  skip_reason: "practice" | "too_fast" | "not_record" | "first_record" | "daily_cap" | null;
};

/** save_test_result 결과. 보상을 받았으면 skip_reason은 null */
export type TestResult = {
  coins: number;
  xp: number;
  skip_reason: "few_questions" | "low_accuracy" | "too_fast" | "daily_cap" | null;
  /** 보상 조건 (안내 문구용) */
  min_questions: number;
  min_accuracy: number;
};

export type { StudyMode };
