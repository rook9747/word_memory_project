import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  type Card,
  type FSRS,
  type Grade,
  type State,
  type StepUnit,
} from "ts-fsrs";
import { CARD_STATES, MASTERED_INTERVAL_DAYS } from "@/lib/constants";
import type { CardStateRow } from "@/lib/types";
import { t } from "@/lib/i18n";

export { Rating };
export type { Card, Grade };

export const GRADES: readonly Grade[] = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy];

const STEP_PATTERN = /^([1-9]\d{0,3})(m|h|d)$/;

/** 학습 단계 값 검사 ("1m", "10m", "1h", "1d") */
export function isValidStep(step: string): step is StepUnit {
  return STEP_PATTERN.test(step);
}

/** "1m 10m" 같은 입력을 단계 배열로. 형식이 틀리면 null */
export function parseSteps(input: string): StepUnit[] | null {
  const parts = input.trim().split(/[\s,→>]+/).filter(Boolean);
  if (parts.length === 0 || parts.length > 10) return null;
  return parts.every(isValidStep) ? (parts as StepUnit[]) : null;
}

export function createScheduler(options: {
  desiredRetention: number;
  learningSteps: readonly string[];
  enableFuzz?: boolean;
}): FSRS {
  const steps = options.learningSteps.filter(isValidStep);
  return fsrs(
    generatorParameters({
      request_retention: options.desiredRetention,
      learning_steps: steps.length > 0 ? steps : ["1m", "10m"],
      enable_fuzz: options.enableFuzz ?? true,
    }),
  );
}

const DAY_MS = 86_400_000;
// 기억 확률 계산용. 가중치가 기본값이라 학습 설정(목표 기억률 · 단계)과 상관없이 같다
const recallModel = fsrs(generatorParameters()).model;

/** 덱 카드 상태로 숙련 카드 수와 지금 기억할 확률 평균(0~1, 복습한 카드가 없으면 null)을 센다 */
export function memoryStats(rows: readonly CardStateRow[], now: Date): { mastered: number; retention: number | null } {
  let mastered = 0;
  let recallSum = 0;
  let reviewed = 0;
  for (const row of rows) {
    if (row.state === CARD_STATES.Review && row.scheduled_days >= MASTERED_INTERVAL_DAYS) mastered += 1;
    if (row.state === CARD_STATES.New || !row.last_review) continue;
    // ts-fsrs의 기존 계산과 같게 지난 날수는 24시간 단위로 버림
    const elapsedDays = Math.max(0, Math.floor((now.getTime() - new Date(row.last_review).getTime()) / DAY_MS));
    recallSum += recallModel.forgettingCurve({ stability: row.stability, difficulty: row.difficulty }, elapsedDays);
    reviewed += 1;
  }
  return { mastered, retention: reviewed > 0 ? recallSum / reviewed : null };
}

/** DB 행 → ts-fsrs Card. 학습 기록이 없으면 신규 카드 */
export function rowToCard(row: CardStateRow | null | undefined, now: Date): Card {
  if (!row) return createEmptyCard(now);
  return {
    due: new Date(row.due),
    stability: row.stability,
    difficulty: row.difficulty,
    scheduled_days: row.scheduled_days,
    learning_steps: row.learning_steps,
    reps: row.reps,
    lapses: row.lapses,
    state: row.state as State,
    last_review: row.last_review ? new Date(row.last_review) : undefined,
  };
}

/** submit_review에 보내는 next_state (card_states 컬럼과 같은 이름) */
export type NextState = {
  due: string;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;
  last_review: string | null;
};

export function cardToNextState(card: Card): NextState {
  return {
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    last_review: card.last_review ? card.last_review.toISOString() : null,
  };
}

export function nextStateToRow(cardId: string, next: NextState, starred: boolean): CardStateRow {
  return { card_id: cardId, ...next, starred };
}

/** 별표를 바꾼 상태 목록. 학습 기록이 없던 카드는 toggle_star 함수처럼 신규 상태로 만든다 */
export function withStarred(
  states: ReadonlyMap<string, CardStateRow>,
  cardId: string,
  starred: boolean,
  now: Date = new Date(),
): Map<string, CardStateRow> {
  const next = new Map(states);
  const row = next.get(cardId);
  next.set(cardId, row ? { ...row, starred } : nextStateToRow(cardId, cardToNextState(createEmptyCard(now)), starred));
  return next;
}

export type RatingPreview = { grade: Grade; card: Card; intervalMs: number; label: string };

/** 평가 버튼 4개에 보여줄 다음 복습까지 남은 기간 (ts-fsrs repeat 결과) */
export function previewRatings(scheduler: FSRS, card: Card, now: Date): RatingPreview[] {
  const preview = scheduler.repeat(card, now);
  return GRADES.map((grade) => {
    const next = preview[grade].card;
    const intervalMs = next.due.getTime() - now.getTime();
    return { grade, card: next, intervalMs, label: formatInterval(intervalMs) };
  });
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function formatInterval(ms: number): string {
  if (ms < MINUTE) return t("1분 미만");
  if (ms < HOUR) return t("{0}분", { 0: Math.round(ms / MINUTE) });
  if (ms < DAY) return t("{0}시간", { 0: Math.round(ms / HOUR) });
  const days = Math.round(ms / DAY);
  if (days < 31) return t("{0}일", { 0: days });
  if (days < 365) return t("{0}개월", { 0: Math.round(days / 30) });
  const years = days / 365;
  return t("{0}년", { 0: years >= 10 ? Math.round(years) : Math.round(years * 10) / 10 });
}
