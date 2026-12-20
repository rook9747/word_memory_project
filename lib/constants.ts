import { getLocale, t } from "@/lib/i18n";
// 고정 값 모음. DB check 제약과 같은 값을 쓰는 항목은 마이그레이션 파일에 같은 목록이 있다.

export const APP_NAME = "VocaQuest";

/** 일일 한도·스트릭·일일 상한의 '하루' 기준 */
export const APP_TIMEZONE = "Asia/Seoul";

// decks.source
export const DECK_SOURCES = ["paste", "csv", "xlsx", "apkg", "manual", "clone"] as const;
export type DeckSource = (typeof DECK_SOURCES)[number];

// review_logs.mode · study_sessions.mode
export const STUDY_MODES = ["flashcards", "review", "write", "spell", "test", "match"] as const;
export type StudyMode = (typeof STUDY_MODES)[number];
export const STUDY_MODE_LABELS: Record<StudyMode, string> = {
  flashcards: t("플래시카드"),
  review: t("FSRS 간격 반복학습"),
  write: t("쓰기 퀴즈"),
  spell: t("받아쓰기"),
  test: "Test",
  match: "Match",
};
/** 이번 단계에서 화면이 있는 학습 모드 */
export const READY_STUDY_MODES: readonly StudyMode[] = ["flashcards", "review", "write", "spell", "test", "match"];
/** 간격 반복학습을 모든 덱 함께 할 때의 ?deck= 값 (없으면 덱 고르기 화면) */
export const REVIEW_ALL_DECKS = "all";

// 쓰기(뜻 보고 단어 입력) · 받아쓰기(발음 듣고 철자 입력)
export const WRITE_MODES = ["write", "spell"] as const;
export type WriteMode = (typeof WRITE_MODES)[number];
/** 쓰기·받아쓰기 화면의 유형 탭 이름 */
export const WRITE_MODE_LABELS: Record<WriteMode, string> = { write: t("쓰기"), spell: t("받아쓰기") };
export const WRITE_SCOPES = ["all", "starred", "chapter"] as const;
export type WriteScope = (typeof WRITE_SCOPES)[number];
export const WRITE_SCOPE_LABELS: Record<WriteScope, string> = { all: t("전체"), starred: t("별표"), chapter: t("챕터") };
/** 문제 수 (null = 전체) */
export const WRITE_QUESTION_COUNTS = [10, 30, 50, null] as const;
/** 문제 수 직접 입력 범위 */
export const WRITE_CUSTOM_COUNT_MIN = 1;
export const WRITE_CUSTOM_COUNT_MAX = 999;
export const WRITE_ORDERS = ["shuffle", "deck"] as const;
export type WriteOrder = (typeof WRITE_ORDERS)[number];
export const WRITE_ORDER_LABELS: Record<WriteOrder, string> = { shuffle: t("섞기"), deck: t("덱 순서") };
export const WRITE_DEFAULT_SETTINGS = {
  scope: "all" as WriteScope,
  count: 30 as number | null,
  order: "shuffle" as WriteOrder,
  followTyping: true,
};
/** 설정을 기기에 기억하는 localStorage 키 */
export const WRITE_SETTINGS_STORAGE_KEY = "vocaquest:write-settings";
/** 덱마다 마지막으로 고른 챕터 (기기에 기억) */
export const LAST_CHAPTER_STORAGE_KEY = "vocaquest:last-chapters";
/** 느리게 듣기 속도 */
export const SPELL_SLOW_RATE = 0.6;
/** 철자 1글자 차이(almost)로 볼 정답 최소 길이 */
export const ALMOST_MIN_LENGTH = 4;
/** 이 시간 안에 발음이 시작되지 않으면 재생 실패로 본다(자동 재생 차단 등) */
export const TTS_START_TIMEOUT_MS = 1500;
/** 음성 목록을 기다리는 시간: 지나도 비어 있으면 '음성 없음' */
export const TTS_VOICES_WAIT_MS = 2000;
/** 제출·다음 직후 이 시간 안의 Enter·클릭은 무시한다 (두 번 눌러 피드백을 건너뛰지 않게) */
export const WRITE_ACTION_LOCK_MS = 250;
/** 결과 화면 '틀린 단어 별표'를 한 번에 보내는 개수 */
export const STAR_BATCH_SIZE = 10;
/** study_sessions.duration_s 상한 (save_study_session 함수와 같은 값) */
export const STUDY_SESSION_MAX_SECONDS = 86_400;

// Match(짝맞추기 타임어택). 쌍 수는 save_match_result 함수와 같은 값
/** 한 판의 쌍 수. 이 수로 끝낸 판만 덱별 최고 기록과 비교한다 */
export const MATCH_PAIRS = 6;
/** 범위에 카드가 이보다 적으면 시작할 수 없다 */
export const MATCH_MIN_PAIRS = 2;
/** 틀린 짝을 고르면 더하는 시간 */
export const MATCH_PENALTY_MS = 1000;
/** 틀린 짝 표시를 지우는 시간 */
export const MATCH_WRONG_FLASH_MS = 400;

// Test(객관식 시험)
/** 보기 수. 덱에 카드가 이보다 적으면 시작할 수 없다 */
export const TEST_CHOICES = 4;
/** 문제 방향: 뜻 보고 단어 고르기 · 단어 보고 뜻 고르기 (문제마다 무작위) */
export const TEST_DIRECTIONS = ["meaning_to_word", "word_to_meaning"] as const;
export type TestDirection = (typeof TEST_DIRECTIONS)[number];
/** 보기를 고른 뒤 다음 문제로 넘어가기까지 (고른 표시를 잠깐 보여 준다) */
export const TEST_ADVANCE_DELAY_MS = 250;
/** 문제 수 기본값 */
export const TEST_DEFAULT_COUNT = 10;

// card_states.state (ts-fsrs State)
export const CARD_STATES = { New: 0, Learning: 1, Review: 2, Relearning: 3 } as const;
export const CARD_STATE_LABELS: Record<number, string> = {
  0: t("신규"),
  1: t("학습 중"),
  2: t("복습"),
  3: t("재학습"),
};

// review_logs.rating (ts-fsrs Rating)
export const RATING_LABELS: Record<1 | 2 | 3 | 4, string> = {
  1: t("다시"),
  2: t("어려움"),
  3: t("알맞음"),
  4: t("쉬움"),
};

// wallet_transactions.currency · reason (purchase = 보물상자, deck_buy · deck_sale = 덱 공유 구매 · 판매 수익, bug_report = 오류 제보 보상)
export const CURRENCIES = ["coin", "xp"] as const;
export const WALLET_REASONS = ["review", "daily_goal", "streak_7", "test", "match", "purchase", "deck_buy", "deck_sale", "bug_report", "mission", "achievement", "admin_grant"] as const;

// 오류 제보 (submit_bug_report · bug_reports check와 같은 값). 보낼 때마다 코인을 준다(사용자 결정: 중복 제보도 지급)
export const BUG_REPORT_MAX = 1000;
export const BUG_REPORT_REWARD = 100;
// 관리자 코인 · XP 지급 (admin_grant와 같은 값). 음수면 회수
export const ADMIN_GRANT_MAX = 100000;
export const ADMIN_GRANT_MEMO_MAX = 100;
export const ADMIN_TABS = [
  { value: "users", label: t("사용자") },
  { value: "grants", label: t("지급 기록") },
  { value: "reports", label: t("오류 제보") },
] as const;
// 관리자 사용자 내역 창: wallet_transactions.reason 한글 이름
export const WALLET_REASON_LABELS: Record<(typeof WALLET_REASONS)[number], string> = {
  review: t("복습"),
  daily_goal: t("일일 목표"),
  streak_7: t("7일 연속"),
  test: "Test",
  match: "Match",
  purchase: t("보물상자"),
  deck_buy: t("덱 구매"),
  deck_sale: t("덱 판매"),
  bug_report: t("오류 제보"),
  mission: t("오늘의 미션"),
  achievement: t("업적"),
  admin_grant: t("관리자 지급"),
};
// 관리자 여러 명 지급 한도 (admin_grant_many와 같은 값)
export const ADMIN_GRANT_MANY_MAX = 500;
// 관리자 오류 제보 거르기 (처음은 미처리)
export const ADMIN_REPORT_FILTERS = [
  { value: "open", label: t("미처리") },
  { value: "resolved", label: t("처리됨") },
  { value: "all", label: t("전체") },
] as const;
export const ADMIN_USER_SORTS = [
  { value: "created", label: t("가입일순") },
  { value: "xp", label: t("XP순") },
  { value: "coins", label: t("코인순") },
] as const;
// 일일 미션 (mission_pool() · get_daily_missions와 같은 값). 사용자 · 날짜(서울)로 섞어 매일 3개
export const DAILY_MISSION_COUNT = 3;
export const DAILY_MISSIONS = {
  review_20: { label: t("FSRS 간격 반복학습 20회"), mode: "review", target: 20, coin: 30, xp: 40 },
  review_50: { label: t("FSRS 간격 반복학습 50회"), mode: "review", target: 50, coin: 60, xp: 90 },
  write_1: { label: t("쓰기 퀴즈 1회 완료"), mode: "write", target: 1, coin: 15, xp: 25 },
  spell_1: { label: t("받아쓰기 1회 완료"), mode: "spell", target: 1, coin: 15, xp: 25 },
  test_1: { label: t("Test 1회 완료"), mode: "test", target: 1, coin: 15, xp: 25 },
  match_1: { label: t("Match 1회 완료"), mode: "match", target: 1, coin: 15, xp: 25 },
} as const satisfies Record<string, { label: string; mode: StudyMode; target: number; coin: number; xp: number }>;
export type DailyMissionKey = keyof typeof DAILY_MISSIONS;

// 업적 · 칭호 (achievement_defs()와 같은 키, 목표 · 보상은 DB 함수가 돌려준다). 칭호 키 = 업적 키
// 화면 순서는 이 목록 순서. 도전은 시간 · 날짜 → 학습 기록 → 학습 모드 → 미션 → 덱 · 코인 · 수집 → 제보
export const ACHIEVEMENT_CATEGORIES = [
  { key: "start", label: t("시작") },
  { key: "study", label: t("학습") },
  { key: "streak", label: t("연속 학습") },
  { key: "deck", label: t("덱 · 단어") },
  { key: "mode", label: t("학습 모드") },
  { key: "mission", label: t("미션") },
  { key: "collect", label: t("수집") },
  { key: "rank", label: t("랭크") },
  { key: "fun", label: t("도전") },
] as const;
export type AchievementCategory = (typeof ACHIEVEMENT_CATEGORIES)[number]["key"];
export const ACHIEVEMENTS: Record<string, { label: string; category: AchievementCategory; title?: string }> = {
  first_login: { label: t("첫 로그인 (구글)"), category: "start" },
  nickname: { label: t("닉네임 정하기"), category: "start" },
  icon: { label: t("프로필 아이콘 바꾸기"), category: "start" },
  first_deck: { label: t("첫 덱 만들기"), category: "start" },
  first_review: { label: t("첫 복습"), category: "start" },
  first_character: { label: t("첫 캐릭터 뽑기"), category: "start" },
  first_mission: { label: t("오늘의 미션 첫 완료"), category: "start" },
  first_report: { label: t("오류·피드백 제보 1회"), category: "start" },
  review_100: { label: t("누적 복습 100회"), category: "study" },
  review_500: { label: t("누적 복습 500회"), category: "study" },
  review_2000: { label: t("누적 복습 2,000회"), category: "study", title: t("복습의 신") },
  streak_2: { label: t("2일 연속 학습"), category: "streak" },
  streak_3: { label: t("3일 연속 학습"), category: "streak" },
  streak_7: { label: t("7일 연속 학습"), category: "streak" },
  streak_14: { label: t("14일 연속 학습"), category: "streak", title: t("성실한 청년") },
  cards_50: { label: t("단어 50장 모으기"), category: "deck" },
  cards_300: { label: t("단어 300장 모으기"), category: "deck" },
  cards_1000: { label: t("단어 1,000장 모으기"), category: "deck", title: t("사전") },
  decks_3: { label: t("덱 3개 만들기"), category: "deck" },
  deck_share: { label: t("덱 공유 1회"), category: "deck" },
  deck_fans_3: { label: t("내 공유 덱을 3명이 받아 가기"), category: "deck", title: t("인싸") },
  all_modes: { label: t("학습 모드 5개 모두 해 보기"), category: "mode" },
  write_5: { label: t("쓰기 퀴즈 5회"), category: "mode" },
  spell_5: { label: t("받아쓰기 5회"), category: "mode" },
  match_5: { label: t("Match 5회"), category: "mode" },
  test_perfect: { label: t("Test 만점 (10문제 이상)"), category: "mode", title: t("범생이") },
  missions_10: { label: t("오늘의 미션 10개 완료"), category: "mission" },
  missions_30: { label: t("오늘의 미션 30개 완료"), category: "mission", title: t("성실한") },
  characters_3: { label: t("캐릭터 3개 모으기"), category: "collect" },
  characters_10: { label: t("캐릭터 10개 모으기"), category: "collect" },
  epic_character: { label: t("에픽 캐릭터 얻기"), category: "collect", title: t("행운아") },
  legendary_character: { label: t("전설 캐릭터 얻기"), category: "collect", title: t("전설") },
  decor_1: { label: t("배경이나 춤 얻기"), category: "collect" },
  tier_silver: { label: t("실버 티어 달성"), category: "rank" },
  tier_gold: { label: t("골드 티어 달성"), category: "rank" },
  xp_top3: { label: t("XP 랭크 3위 안에 들기"), category: "rank", title: t("시상대") },
  monthly_top3: { label: t("월간 XP 3위 안에 들기"), category: "rank", title: t("이달의 강자") },
  monthly_first: { label: t("월간 XP 1등"), category: "rank", title: t("1황") },
  night_owl: { label: t("새벽 2~5시에 복습 20회"), category: "fun", title: t("올빼미") },
  early_bird: { label: t("아침 5~7시에 복습 20회"), category: "fun", title: t("아침형 인간") },
  monday_morning: { label: t("월요일 아침 6~9시에 학습"), category: "fun", title: t("월요병 극복") },
  friday_night: { label: t("금요일 밤 9~12시에 학습"), category: "fun", title: t("불금 반납") },
  cinderella: { label: t("밤 11시 50분 ~ 0시 10분에 학습"), category: "fun", title: t("신데렐라") },
  weekend: { label: t("토 · 일 이틀 모두 학습"), category: "fun", title: t("주말 반납") },
  christmas: { label: t("12월 25일에 학습"), category: "fun", title: t("크리스마스의 기적") },
  new_year: { label: t("1월 1일에 학습"), category: "fun", title: t("새해 결심") },
  daily_review_300: { label: t("하루에 복습 300회"), category: "fun", title: t("공부 중독") },
  easy_100: { label: t("하루에 '쉬움' 100번"), category: "fun", title: t("허세왕") },
  reflex_50: { label: t("하루에 1초 안에 답한 복습 50회"), category: "fun", title: t("반사신경") },
  goldfish: { label: t("한 카드에 '다시' 10번"), category: "fun", title: t("금붕어") },
  obsession: { label: t("한 카드를 10번 복습"), category: "fun", title: t("집착") },
  multitasker: { label: t("하루에 학습 모드 5개 모두 하기"), category: "fun", title: t("멀티태스커") },
  same_deck_5: { label: t("하루에 같은 덱 5번 학습"), category: "fun", title: t("한 우물") },
  fast_match: { label: t("Match를 15초 안에 끝내기"), category: "fun", title: t("번개손") },
  slow_match: { label: t("Match가 60초 넘게 걸리기"), category: "fun", title: t("거북이") },
  write_10_day: { label: t("하루에 쓰기 퀴즈 10회"), category: "fun", title: t("손목 보호대") },
  spell_perfect: { label: t("받아쓰기 만점 (20문제 이상)"), category: "fun", title: t("절대음감") },
  test_zero: { label: t("Test에서 하나도 못 맞히기 (10문제 이상)"), category: "fun", title: t("창의적 오답러") },
  perfect_day: { label: t("하루에 오늘의 미션 3개 모두 완료"), category: "fun", title: t("완벽주의자") },
  decks_10: { label: t("덱 10개 만들기"), category: "fun", title: t("덱 부자") },
  shopper_3: { label: t("덱 공유에서 덱 3개 받아 오기"), category: "fun", title: t("쇼핑왕") },
  deck_sales_1000: { label: t("덱 공유로 코인 1,000개 벌기"), category: "fun", title: t("사업가") },
  rich_3000: { label: t("코인 3,000개 모으기"), category: "fun", title: t("재벌") },
  broke: { label: t("코인 500개 이상 있다가 0개 되기"), category: "fun", title: t("탕진잼") },
  box_50: { label: t("보물상자 50번 열기"), category: "fun", title: t("뽑기 중독") },
  dancer_3: { label: t("춤 3개 모으기"), category: "fun", title: t("댄싱머신") },
  reports_3_day: { label: t("하루에 오류·피드백 제보 3회"), category: "fun", title: t("프로 불편러") },
  reports_10: { label: t("오류·피드백 제보 10회"), category: "fun", title: t("악성 민원인") },
};

/** 푸터에 보일 만든 사람 이름 */
export const FOOTER_OWNER = t("김경록");

// 일일 목표: 오늘 FSRS 복습 횟수 (reward_config.daily_goal_cards와 같은 값, 홈 링 표시용)
export const DAILY_GOAL_REVIEWS = 50;
// 홈 '내 단어 덱'에 보여 줄 덱 수 (나머지는 내 덱 화면에서)
export const HOME_DECK_COUNT = 3;
// 숙련 카드: 복습 상태이면서 다음 복습까지 이 일수 이상 (Anki '익숙한 카드' 기준)
export const MASTERED_INTERVAL_DAYS = 21;
// 헤더 검색: 입력을 멈추고 단어(DB)를 찾기까지 기다리는 시간, 묶음마다 보여 줄 개수
export const SEARCH_DEBOUNCE_MS = 300;
export const SEARCH_WORD_LIMIT = 20;
export const SEARCH_LIBRARY_LIMIT = 5;

// 꾸미기 아이템: items.slot · items.rarity (DB 체크 제약과 같은 값)
export const ITEM_SLOTS = ["character", "background", "dance"] as const;
export type ItemSlot = (typeof ITEM_SLOTS)[number];
export const ITEM_SLOT_LABELS: Record<ItemSlot, string> = { character: t("캐릭터"), background: t("배경"), dance: t("춤") };
// 옷장 탭 · 상점 분류로 연 칸 (새 종류는 단계마다 따로 연다)
export const CLOSET_SLOTS = ["character", "background", "dance"] as const satisfies readonly ItemSlot[];
export type ClosetSlot = (typeof CLOSET_SLOTS)[number];
export const SHOP_SLOTS = ["character", "background", "dance"] as const satisfies readonly ItemSlot[];
export type ShopSlot = (typeof SHOP_SLOTS)[number];
// 대표 캐릭터가 없을 때 춤을 미리 보여 줄 캐릭터
export const DANCE_PREVIEW_CHARACTER = "character-robot";
// 배경을 고르지 않았을 때(avatar_config.background 없음)의 무대 배경 이름. 그림은 연보라 바탕색
export const DEFAULT_BACKGROUND_NAME = t("기본 연보라");
// 춤을 고르지 않았을 때(avatar_config.dance 없음): 무대에서 대기 동작
export const DEFAULT_DANCE_NAME = t("춤 없음");
// 내 프로필(옷장) 고르기 칸: 한 쪽에 3×3
export const CLOSET_PAGE_SIZE = 9;
// 도감 칸: 한 쪽에 12칸 (PC 6×2 · 태블릿 4×3 · 휴대폰 3×4)
export const COLLECTION_PAGE_SIZE = 12;
export const ITEM_RARITIES = ["common", "rare", "epic", "legendary"] as const;
export type ItemRarity = (typeof ITEM_RARITIES)[number];
export const ITEM_RARITY_LABELS: Record<ItemRarity, string> = {
  common: t("일반"),
  rare: t("희귀"),
  epic: t("에픽"),
  legendary: t("전설"),
};
// 등급별 등장 연출: 점프 꼭대기 높이(캐릭터 키 1 기준, 0.5가 화면 위 끝) · 공중 회전 바퀴 수
// · 빛 색(받침대 빛 · 상자 틈 빛 · 반짝이, 등급 뱃지와 같은 색 토큰, 없으면 흰색) · 착지한 뒤 조명 아래 머무는 초
// · 위에서 쏘는 조명 수(있으면 무대를 어둡게 하고 뒤에 빛살) · 뚜껑이 열릴 때 터지는 반짝이 수 · 화면 가장자리 번쩍임
// · 튀어나올 때 팡파르(효과음)
export const REVEAL_BY_RARITY: Record<
  ItemRarity,
  {
    apex: number;
    spins: number;
    glow: string | null;
    hold: number;
    spotlights: number;
    sparks: number;
    edge: boolean;
    fanfare: boolean;
  }
> = {
  common: { apex: 0.42, spins: 1, glow: null, hold: 0, spotlights: 0, sparks: 24, edge: false, fanfare: false },
  rare: { apex: 0.46, spins: 1, glow: "--xp", hold: 0, spotlights: 0, sparks: 40, edge: false, fanfare: false },
  epic: { apex: 0.48, spins: 1, glow: "--epic", hold: 1.2, spotlights: 2, sparks: 70, edge: false, fanfare: false },
  legendary: { apex: 0.5, spins: 2, glow: "--coin", hold: 1.8, spotlights: 3, sparks: 110, edge: true, fanfare: true },
};
/** 화면 테마. system = 기기 설정을 따름 */
export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];
export const DEFAULT_THEME: Theme = "system";
export const THEME_LABELS: Record<Theme, string> = {
  system: t("기기 설정"),
  light: t("라이트"),
  dark: t("다크"),
};
/** 화면 테마를 기기에 기억하는 localStorage 키 */
export const THEME_STORAGE_KEY = "vocaquest:theme";
/** 다크일 때 html에 붙는 클래스 (globals.css .dark) */
export const THEME_DARK_CLASS = "dark";
/** 효과음 켜기 · 끄기를 기기에 기억하는 localStorage 키 (처음에는 켜짐) */
export const SOUND_EFFECTS_STORAGE_KEY = "vocaquest:sound-effects";
/** 구글 로그인으로 페이지를 떠나기 직전 '받을 수 있던 업적' (돌아와서 새로 달성한 업적만 알리려고) */
export const LOGIN_ACHIEVEMENTS_STORAGE_KEY = "vocaquest:login-achievements";
/** 효과음 크기(%)를 기기에 기억하는 localStorage 키 */
export const SOUND_VOLUME_STORAGE_KEY = "vocaquest:sound-volume";
/** 효과음 크기(%): 100이면 가장 큰 소리가 겨우 깨지지 않는 정도, 처음 값 50 */
export const SOUND_VOLUME_RANGE = { min: 10, max: 100, step: 10, initial: 50 } as const;
// 보물상자 단계 (boxes.tier, DB 체크 제약과 같은 값): 같은 캐릭터 묶음에서 등급 배수만 달리해 뽑는다
export const BOX_TIERS = ["basic", "plus", "premium"] as const;
export type BoxTier = (typeof BOX_TIERS)[number];
export const BOX_TIER_LABELS: Record<BoxTier, string> = { basic: t("기본"), plus: t("희귀 확률 UP"), premium: t("희귀 이상 100% 보장") };
// 확정 상자: 코인으로 뽑을 때마다 1씩 쌓여 이만큼 모이면 최고급 상자를 한 번 무료로 (open_box와 같은 값)
export const BOX_MILEAGE_GOAL = 10;
// 상자 색 (상점 카드 그림 · 뽑기 화면 3D 상자 공통): 몸통 · 뚜껑 · 띠 · 자물쇠 · 보석(없으면 null)
export const CHEST_COLORS: Record<
  BoxTier,
  { body: string; lid: string; band: string; lock: string; gem: string | null }
> = {
  basic: { body: "#d97706", lid: "#f59e0b", band: "#92400e", lock: "#fef3c7", gem: null },
  plus: { body: "#2e3fd1", lid: "#3b4fe4", band: "#1e2540", lock: "#e0f2fe", gem: "#0ea5e9" },
  premium: { body: "#0ea5e9", lid: "#38bdf8", band: "#fbbf24", lock: "#fef3c7", gem: "#f59e0b" },
};
// 3D 모델(asset_key.glb): character-* 사람(Kenney Mini Characters), animal-* 동물(Kenney Cube Pets)
export const CHARACTER_MODEL_DIRS = { human: "/models/characters", animal: "/models/animals" } as const;
export const CHARACTER_PREVIEW_DIR = "/avatar/previews";
// 모델 종류별 클립: 대기 · 공중(없으면 대기 자세) · 착지 후 기쁨(times번 반복)
export const CHARACTER_CLIPS = {
  human: { idle: "idle", air: "jump", celebrate: "emote-yes", times: 1 },
  animal: { idle: "idle", air: null, celebrate: "dance", times: 2 },
} as const;

// profiles 기본값 (DB default와 같은 값)
export const DEFAULT_SETTINGS = {
  desired_retention: 0.9,
  daily_new_limit: 20,
  daily_review_limit: 200,
  learning_steps: ["1m", "10m"],
} as const;
export const RETENTION_RANGE = { min: 0.7, max: 0.99, step: 0.01 } as const;
export const DAILY_LIMIT_MAX = 9999;

/** 학습 중 카드를 기한 전에 미리 보여줄 수 있는 범위(분). 큐가 비었을 때만 쓴다. */
export const LEARN_AHEAD_MINUTES = 20;

// 덱 언어 (제한은 없고, 목록에 없으면 코드를 직접 입력)
export const DEFAULT_LANG_FRONT = "en";
/** 뜻 언어 기본값은 화면 언어를 따른다 */
export const DEFAULT_LANG_BACK = getLocale() === "ja" ? "ja" : "ko";
export const LANGUAGES: readonly { code: string; label: string; tts: string }[] = [
  { code: "en", label: t("영어"), tts: "en-US" },
  { code: "ko", label: t("한국어"), tts: "ko-KR" },
  { code: "ja", label: t("일본어"), tts: "ja-JP" },
  { code: "zh", label: t("중국어"), tts: "zh-CN" },
  { code: "es", label: t("스페인어"), tts: "es-ES" },
  { code: "fr", label: t("프랑스어"), tts: "fr-FR" },
  { code: "de", label: t("독일어"), tts: "de-DE" },
  { code: "vi", label: t("베트남어"), tts: "vi-VN" },
  { code: "ru", label: t("러시아어"), tts: "ru-RU" },
];

// 가져오기
export const IMPORT_MAX_ROWS = 5000;

/** 단어 넣기 'AI로 만들기' 탭의 프롬프트 설정 */
export const AI_PROMPT_LEVELS = [
  { value: "elementary", label: t("초등") },
  { value: "middle", label: t("중학") },
  { value: "high", label: t("고등") },
  { value: "suneung", label: t("수능") },
  { value: "toeic", label: t("토익") },
  { value: "advanced", label: t("고급 (대학 이상)") },
] as const;
export const AI_PROMPT_COUNT = { min: 5, max: 200, default: 50 } as const;
export const AI_PROMPT_CONDITION_MAX = 300;
/** 조건 칸 아래 눌러서 덧붙이는 예시 */
export const AI_PROMPT_CONDITION_CHIPS = [
  t("품사를 메모에"),
  t("발음기호를 메모에"),
  t("숙어·구동사 포함"),
  t("너무 쉬운 단어 제외"),
  t("시험 빈출 단어 위주"),
] as const;
/** AI로 만들기: 프롬프트를 복사한 뒤 여는 AI 채팅 */
export const AI_CHAT_LINKS = [
  { name: "ChatGPT", url: "https://chatgpt.com/" },
  { name: "Gemini", url: "https://gemini.google.com/app" },
  { name: "Claude", url: "https://claude.ai/new" },
] as const;
/** 가져오기에 쓸 수 있는 파일 (CSV·엑셀·Anki) */
export const IMPORT_FILE_EXTENSIONS = [".csv", ".tsv", ".txt", ".xlsx", ".xls", ".apkg"] as const;
export const IMPORT_FILE_ACCEPT = IMPORT_FILE_EXTENSIONS.join(",");
/** Anki 덱(.apkg)은 노트 수가 많아 따로 둔다 */
export const IMPORT_MAX_ROWS_APKG = 20000;
/** .apkg 파일 크기 상한 (바이트) */
export const APKG_MAX_BYTES = 100 * 1024 * 1024;
/** .apkg 뜻 필드에서 뜻이 놓인 곳: 자동(덱에서 감지) · 맨 아래 · 맨 위 */
export const MEANING_POSITIONS = ["auto", "end", "start"] as const;
export type MeaningPosition = (typeof MEANING_POSITIONS)[number];
export const MEANING_POSITION_LABELS: Record<MeaningPosition, string> = { auto: t("자동"), end: t("맨 아래"), start: t("맨 위") };
/** .apkg 카드당 남길 예문 수 (null = 전체) */
export const APKG_EXAMPLE_LIMITS = [1, 2, 3, null] as const;
export const APKG_DEFAULT_EXAMPLE_LIMIT = 2;
/** 뜻 위치 감지에 쓸 노트 수 (큰 덱에서도 빠르게) */
export const MEANING_DETECT_SAMPLE = 300;
/** sql.js wasm 위치 (public/, postinstall이 node_modules에서 복사) */
export const SQL_WASM_PATH = "/sql-wasm.wasm";
export const INSERT_BATCH_SIZE = 500;
export const TEMPLATE_FILE_NAME = "vocaquest-template";
export const TEMPLATE_HEADER = [t("단어"), t("뜻"), t("예문"), t("메모")] as const;
export const TEMPLATE_ROWS: readonly (readonly string[])[] = [
  ["apple", t("사과"), "I eat an apple every morning.", t("과일")],
  ["borrow", t("빌리다"), "Can I borrow your pen?", ""],
  ["candid", t("솔직한"), "She gave a candid answer.", t("형용사")],
];

// 챕터: 덱의 카드를 N개씩 묶어 보기. 범위는 DB(decks.chapter_size check, set_deck_chapters)와 같다
export const CHAPTER_SIZE_MIN = 5;
export const CHAPTER_SIZE_MAX = 500;
export const CHAPTER_SIZE_DEFAULT = 30;
export const CHAPTER_LABEL = "Chapter";

// 덱 상점 (docs/deck-shop.md). 가격 · 장수 · 설명 길이는 publish_deck 함수 · deck_listings check와 같은 값
/** 가격 상한(코인). 0이면 무료 */
export const DECK_PRICE_MAX = 300;
/** 팔릴 때 판매자가 받는 몫(%, buy_deck과 같은 값). 나머지는 사라진다 */
export const DECK_SELLER_SHARE_PERCENT = 70;
/** 상점에 올릴 수 있는 덱의 카드 수 */
export const DECK_LISTING_MIN_CARDS = 20;
export const DECK_LISTING_MAX_CARDS = 2000;
export const DECK_DESCRIPTION_MAX = 200;
/** 사기 전에 보여 주는 앞쪽 카드 수 (get_deck_preview와 같은 값) */
export const DECK_PREVIEW_CARDS = 10;

/** 덱 상점 안 탭 */
export const DECK_SHOP_TABS = [
  { key: "all", label: t("전체") },
  { key: "mine", label: t("내가 올린 덱") },
] as const;
export type DeckShopTab = (typeof DECK_SHOP_TABS)[number]["key"];

/** 덱 상점 정렬 (같으면 최신순) */
export const DECK_SHOP_SORTS = [
  { key: "latest", label: t("최신순") },
  { key: "popular", label: t("인기순") },
  { key: "price", label: t("가격 낮은순") },
] as const;
export type DeckShopSort = (typeof DECK_SHOP_SORTS)[number]["key"];

// XP 랭크 (wiki 2-4장). 티어는 쌓인 XP로만 정한다. 하루 목표를 채우면 약 130XP
export const XP_TIERS = [
  { key: "bronze", label: t("브론즈"), minXp: 0 },
  { key: "silver", label: t("실버"), minXp: 300 },
  { key: "gold", label: t("골드"), minXp: 1500 },
  { key: "platinum", label: t("플래티넘"), minXp: 5000 },
  { key: "diamond", label: t("다이아"), minXp: 15000 },
] as const;
export type XpTier = (typeof XP_TIERS)[number]["key"];
/** 순위표에 보여 줄 위쪽 인원 (get_xp_leaderboard와 같은 값) */
export const LEADERBOARD_SIZE = 50;
/** 휴대폰 상단 바의 코인 · XP는 이 값부터 '1.2만'처럼 줄여 보여 준다 */
export const HEADER_COMPACT_FROM = 10000;

/** 업적 달성 알림만 오른쪽 위에 따로 띄우는 Toaster id · 한 번에 하나씩 보여 줄 최대 개수(넘으면 'N개 달성' 하나로) */
export const ACHIEVEMENT_TOASTER_ID = "achievement";
export const ACHIEVEMENT_TOAST_MAX = 3;
/** XP 랭크 맨 위 시상대에 세울 인원 (1 · 2 · 3등) */
export const PODIUM_SIZE = 3;
/** 시상대 등장 간격(초): 3등 → 2등 → 1등 순서로 한 칸씩 */
export const PODIUM_ENTRANCE_GAP = 0.9;
/** 1등이 착지할 때 떨어지는 색종이 수 */
export const PODIUM_CONFETTI = 40;
/** 닉네임 길이 (profiles_nickname_check와 같은 값) */
export const NICKNAME_MAX = 12;
/** 닉네임이 없는 사람 표시 (순위표 · 덱 상점 판매자) */
export const NICKNAME_FALLBACK = t("익명 학습자");
/** 2D 프로필 아이콘 (profiles_icon_check와 같은 키). 그림은 components/profile/profile-icon.tsx */
export const PROFILE_ICONS = [
  { key: "robot-blue", label: t("파랑 로봇") },
  { key: "robot-mint", label: t("민트 로봇") },
  { key: "robot-yellow", label: t("노랑 로봇") },
  { key: "robot-purple", label: t("보라 로봇") },
  { key: "cat", label: t("고양이") },
  { key: "penguin", label: t("펭귄") },
  { key: "bear", label: t("곰") },
  { key: "bunny", label: t("토끼") },
  { key: "puppy", label: t("강아지") },
  { key: "fox", label: t("여우") },
  { key: "panda", label: t("판다") },
  { key: "frog", label: t("개구리") },
] as const;
export type ProfileIconKey = (typeof PROFILE_ICONS)[number]["key"];
/** 새 계정 아이콘 (profiles.icon 기본값과 같은 값) */
export const DEFAULT_PROFILE_ICON: ProfileIconKey = "robot-blue";

/** 페이지 맨 위 브레드크럼의 단계 이름 (맨 앞 집 아이콘이 홈) */
export const BREADCRUMB_LABELS = {
  decks: t("덱"),
  addCards: t("단어 추가"),
  shop: t("상점"),
  deckShare: t("덱 공유"),
  collection: t("도감"),
  me: t("내 프로필"),
  rank: t("XP 랭크"),
  settings: t("학습 설정"),
  admin: t("관리자"),
  achievements: t("업적"),
} as const;

// 목록·조회
export const CARD_PAGE_SIZE = 50;
/** Supabase(PostgREST) 한 번에 돌려주는 최대 행 수 */
export const SUPABASE_PAGE_SIZE = 1000;

// 로그인이 필요한 경로 (비로그인 접근 시 메인으로)
export const PROTECTED_PATHS = ["/decks", "/study", "/settings", "/me", "/shop", "/share", "/rank", "/achievements", "/admin"] as const;
