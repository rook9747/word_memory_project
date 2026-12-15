import { describe, expect, it } from "vitest";
import {
  cardToNextState,
  createScheduler,
  formatInterval,
  nextStateToRow,
  parseSteps,
  previewRatings,
  Rating,
  rowToCard,
  withStarred,
} from "@/lib/fsrs";
import { CARD_STATES } from "@/lib/constants";

const NOW = new Date("2026-12-04T00:00:00.000Z");
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
// 테스트는 무작위 퍼즈 없이 결정적으로 계산한다
const scheduler = createScheduler({ desiredRetention: 0.9, learningSteps: ["1m", "10m"], enableFuzz: false });

function minutesUntil(due: Date, from: Date = NOW) {
  return (due.getTime() - from.getTime()) / MINUTE;
}

describe("신규 카드 평가별 상태 전이 (학습 단계 1분 → 10분)", () => {
  const card = rowToCard(null, NOW);

  it("기록이 없으면 지금 기한인 신규 카드", () => {
    expect(card.state).toBe(CARD_STATES.New);
    expect(card.due.getTime()).toBe(NOW.getTime());
    expect(card.reps).toBe(0);
  });

  it("다시 → 학습 중, 1분 뒤", () => {
    const next = scheduler.next(card, NOW, Rating.Again).card;
    expect(next.state).toBe(CARD_STATES.Learning);
    expect(minutesUntil(next.due)).toBe(1);
  });

  it("어려움 → 학습 중, 1분과 10분 사이", () => {
    const next = scheduler.next(card, NOW, Rating.Hard).card;
    expect(next.state).toBe(CARD_STATES.Learning);
    expect(minutesUntil(next.due)).toBeGreaterThan(1);
    expect(minutesUntil(next.due)).toBeLessThan(10);
  });

  it("알맞음 → 학습 중, 다음 단계(10분)", () => {
    const next = scheduler.next(card, NOW, Rating.Good).card;
    expect(next.state).toBe(CARD_STATES.Learning);
    expect(minutesUntil(next.due)).toBe(10);
    expect(next.learning_steps).toBe(1);
  });

  it("쉬움 → 바로 복습 단계, 하루 이상 뒤", () => {
    const next = scheduler.next(card, NOW, Rating.Easy).card;
    expect(next.state).toBe(CARD_STATES.Review);
    expect(next.due.getTime() - NOW.getTime()).toBeGreaterThanOrEqual(DAY);
  });

  it("알맞음 두 번이면 학습 단계를 마치고 복습 단계로", () => {
    const first = scheduler.next(card, NOW, Rating.Good).card;
    const later = new Date(first.due.getTime());
    const second = scheduler.next(first, later, Rating.Good).card;
    expect(second.state).toBe(CARD_STATES.Review);
    expect(second.scheduled_days).toBeGreaterThanOrEqual(1);
  });
});

describe("복습 카드 평가별 상태 전이", () => {
  const review = scheduler.next(rowToCard(null, NOW), NOW, Rating.Easy).card;
  const dueTime = new Date(review.due.getTime());

  it("다시 → 재학습, 실수 횟수 +1", () => {
    const next = scheduler.next(review, dueTime, Rating.Again).card;
    expect(next.state).toBe(CARD_STATES.Relearning);
    expect(next.lapses).toBe(review.lapses + 1);
  });

  it("어려움·알맞음·쉬움 → 복습 유지, 간격은 어려움 ≤ 알맞음 ≤ 쉬움", () => {
    const hard = scheduler.next(review, dueTime, Rating.Hard).card;
    const good = scheduler.next(review, dueTime, Rating.Good).card;
    const easy = scheduler.next(review, dueTime, Rating.Easy).card;
    for (const next of [hard, good, easy]) expect(next.state).toBe(CARD_STATES.Review);
    expect(hard.scheduled_days).toBeLessThanOrEqual(good.scheduled_days);
    expect(good.scheduled_days).toBeLessThanOrEqual(easy.scheduled_days);
  });

  it("목표 기억률을 높이면 다음 간격이 짧아진다", () => {
    const strict = createScheduler({ desiredRetention: 0.97, learningSteps: ["1m", "10m"], enableFuzz: false });
    const relaxed = createScheduler({ desiredRetention: 0.8, learningSteps: ["1m", "10m"], enableFuzz: false });
    const strictNext = strict.next(review, dueTime, Rating.Good).card;
    const relaxedNext = relaxed.next(review, dueTime, Rating.Good).card;
    expect(strictNext.scheduled_days).toBeLessThan(relaxedNext.scheduled_days);
  });
});

describe("DB 행 ↔ ts-fsrs Card", () => {
  it("submit_review로 보낸 next_state를 다시 읽으면 같은 카드가 된다(새로고침·다른 기기)", () => {
    const next = scheduler.next(rowToCard(null, NOW), NOW, Rating.Good).card;
    const row = nextStateToRow("card-1", cardToNextState(next), false);
    const restored = rowToCard(row, NOW);
    expect(restored).toEqual(next);
  });

  it("next_state에는 card_states 컬럼이 모두 있다", () => {
    const state = cardToNextState(rowToCard(null, NOW));
    expect(Object.keys(state).sort()).toEqual(
      ["due", "stability", "difficulty", "scheduled_days", "learning_steps", "reps", "lapses", "state", "last_review"].sort(),
    );
  });

  it("다시 읽은 카드로 계산해도 같은 다음 일정이 나온다", () => {
    const first = scheduler.next(rowToCard(null, NOW), NOW, Rating.Good).card;
    const restored = rowToCard(nextStateToRow("c", cardToNextState(first), false), NOW);
    const later = new Date(NOW.getTime() + 10 * MINUTE);
    expect(scheduler.next(restored, later, Rating.Good).card).toEqual(scheduler.next(first, later, Rating.Good).card);
  });

  it("별표만 바꾼 신규 카드는 신규 상태로 저장된다", () => {
    const states = withStarred(new Map(), "c1", true, NOW);
    expect(states.get("c1")).toMatchObject({ state: CARD_STATES.New, starred: true, reps: 0 });
  });
});

describe("평가 버튼 미리보기", () => {
  it("repeat 결과로 4개 버튼의 남은 기간을 만든다", () => {
    const labels = previewRatings(scheduler, rowToCard(null, NOW), NOW).map((preview) => preview.label);
    expect(labels).toHaveLength(4);
    expect(labels[0]).toBe("1분");
    expect(labels[2]).toBe("10분");
    expect(labels[3]).toMatch(/일$/);
  });

  it("기간 표기", () => {
    expect(formatInterval(30_000)).toBe("1분 미만");
    expect(formatInterval(10 * MINUTE)).toBe("10분");
    expect(formatInterval(3 * 60 * MINUTE)).toBe("3시간");
    expect(formatInterval(8 * DAY)).toBe("8일");
    expect(formatInterval(90 * DAY)).toBe("3개월");
    expect(formatInterval(730 * DAY)).toBe("2년");
  });
});

describe("학습 단계 입력", () => {
  it("올바른 형식만 받는다", () => {
    expect(parseSteps("1m 10m")).toEqual(["1m", "10m"]);
    expect(parseSteps("1m, 1h, 1d")).toEqual(["1m", "1h", "1d"]);
    expect(parseSteps("1분")).toBeNull();
    expect(parseSteps("0m")).toBeNull();
    expect(parseSteps("")).toBeNull();
  });
});
