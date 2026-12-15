import { describe, expect, it } from "vitest";
import { CARD_STATES } from "@/lib/constants";
import { addDays, displayStreak, seoulDate } from "@/lib/day";
import { buildQueue, countToday, pickNext } from "@/lib/queue";
import type { CardStateRow } from "@/lib/types";

const NOW = new Date("2026-12-04T03:00:00.000Z");
const MINUTE = 60_000;

function state(cardId: string, kind: number, dueOffsetMin: number): CardStateRow {
  return {
    card_id: cardId,
    due: new Date(NOW.getTime() + dueOffsetMin * MINUTE).toISOString(),
    stability: 1,
    difficulty: 5,
    scheduled_days: 1,
    learning_steps: 0,
    reps: 1,
    lapses: 0,
    state: kind,
    last_review: NOW.toISOString(),
    starred: false,
  };
}

const cards = ["r1", "r2", "l1", "n1", "n2", "n3", "future", "starredNew"].map((id, position) => ({ id, position }));
const states = new Map<string, CardStateRow>([
  ["r1", state("r1", CARD_STATES.Review, -60)],
  ["r2", state("r2", CARD_STATES.Review, -600)],
  ["l1", state("l1", CARD_STATES.Learning, -1)],
  ["future", state("future", CARD_STATES.Review, 600)],
  ["starredNew", { ...state("starredNew", CARD_STATES.New, 0), reps: 0, starred: true }],
]);

describe("오늘의 복습 큐", () => {
  it("기한 지난 카드(오래된 순) → 학습 중 → 신규 순서", () => {
    const { entries, counts } = buildQueue({
      cards,
      states,
      now: NOW,
      newLimit: 20,
      reviewLimit: 200,
      todayNewDone: 0,
      todayReviewDone: 0,
    });
    expect(entries.map((entry) => entry.card.id)).toEqual(["r2", "r1", "l1", "n1", "n2", "n3", "starredNew"]);
    expect(counts).toEqual({ due: 2, learning: 1, new: 4, total: 7 });
  });

  it("기한이 안 된 카드는 넣지 않는다", () => {
    const { entries } = buildQueue({
      cards,
      states,
      now: NOW,
      newLimit: 20,
      reviewLimit: 200,
      todayNewDone: 0,
      todayReviewDone: 0,
    });
    expect(entries.some((entry) => entry.card.id === "future")).toBe(false);
  });

  it("일일 한도에서 오늘 이미 본 수를 뺀다 (학습 중 카드는 한도 없음)", () => {
    const { counts } = buildQueue({
      cards,
      states,
      now: NOW,
      newLimit: 3,
      reviewLimit: 1,
      todayNewDone: 1,
      todayReviewDone: 0,
    });
    expect(counts).toEqual({ due: 1, learning: 1, new: 2, total: 4 });
  });

  it("한도를 다 썼으면 0장", () => {
    const { counts } = buildQueue({
      cards,
      states,
      now: NOW,
      newLimit: 2,
      reviewLimit: 2,
      todayNewDone: 5,
      todayReviewDone: 2,
    });
    expect(counts.new).toBe(0);
    expect(counts.due).toBe(0);
  });

  it("오늘 본 수: 평가 직전 상태로 신규·복습을 센다", () => {
    expect(
      countToday([
        { state: CARD_STATES.New, deck_id: null },
        { state: CARD_STATES.Learning, deck_id: null },
        { state: CARD_STATES.Review, deck_id: null },
        { state: CARD_STATES.Review, deck_id: null },
        { state: CARD_STATES.Relearning, deck_id: null },
      ]),
    ).toEqual({ newDone: 1, reviewDone: 2 });
  });
});

describe("세션 중 다음 카드", () => {
  const now = NOW.getTime();

  it("기한이 된 학습 중 카드를 큐보다 먼저", () => {
    expect(pickNext(["a", "b"], [{ id: "x", due: now - 1 }], now).current).toBe("x");
  });

  it("기한 전 학습 중 카드는 큐 뒤로", () => {
    const picked = pickNext(["a"], [{ id: "x", due: now + 5 * MINUTE }], now);
    expect(picked.current).toBe("a");
    expect(picked.pending).toHaveLength(1);
  });

  it("큐가 비면 20분 안에 기한이 오는 학습 중 카드를 미리", () => {
    expect(pickNext([], [{ id: "x", due: now + 10 * MINUTE }], now).current).toBe("x");
    expect(pickNext([], [{ id: "x", due: now + 30 * MINUTE }], now).current).toBeNull();
  });
});

describe("Asia/Seoul 하루 경계", () => {
  it("UTC 15:00은 서울 기준 다음 날", () => {
    expect(seoulDate(new Date("2026-12-04T14:59:59Z"))).toBe("2026-12-04");
    expect(seoulDate(new Date("2026-12-04T15:00:00Z"))).toBe("2026-12-05");
  });

  it("날짜 더하기는 월·연 경계를 넘는다", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("어제 학습했으면 스트릭 유지, 그 전이면 0", () => {
    const now = new Date("2026-12-04T03:00:00Z");
    expect(displayStreak(5, "2026-12-04", now)).toBe(5);
    expect(displayStreak(5, "2026-12-03", now)).toBe(5);
    expect(displayStreak(5, "2026-12-02", now)).toBe(0);
    expect(displayStreak(5, null, now)).toBe(0);
  });
});
