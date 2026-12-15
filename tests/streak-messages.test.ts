import { describe, expect, it } from "vitest";
import { PROFILE_ICONS } from "@/lib/constants";
import { NO_CARDS_TITLE, STREAK_MESSAGES, TIER_MIN_DAYS, streakMessage, streakTier } from "@/lib/streak-messages";

describe("streakTier", () => {
  // [연속 일수, 기대 구간의 시작 일수] — 구간 0 / 1 / 2 / 3 / 4~5 / 6~9 / 10+
  const cases: [number, number][] = [
    [0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 4], [6, 6],
    [7, 6], [9, 6], [10, 10], [11, 10], [15, 10], [21, 10], [100, 10],
  ];

  it.each(cases)("%i일이면 %i일 구간", (days, minDays) => {
    expect(TIER_MIN_DAYS[streakTier(days)]).toBe(minDays);
  });
});

describe("streakMessage", () => {
  const expected: Record<string, keyof typeof STREAK_MESSAGES> = {
    "robot-blue": "robot",
    "robot-mint": "alien",
    "robot-yellow": "propellerBot",
    "robot-purple": "heartBot",
    cat: "cat",
    penguin: "penguin",
    bear: "bear",
    bunny: "rabbit",
    puppy: "dog",
    fox: "fox",
    panda: "panda",
    frog: "frog",
  };

  it("12개 아이콘이 모두 맞는 캐릭터와 이어진다", () => {
    expect(PROFILE_ICONS).toHaveLength(12);
    for (const { key } of PROFILE_ICONS) {
      expect(streakMessage(key, 0).character).toBe(expected[key]);
    }
  });

  it("불꽃 문구와 큰 제목은 같은 캐릭터 · 같은 구간 줄에서 온다", () => {
    for (const { key } of PROFILE_ICONS) {
      for (const days of [0, 1, 2, 3, 4, 6, 10, 100]) {
        const message = streakMessage(key, days);
        expect(STREAK_MESSAGES[message.character][streakTier(days)]).toEqual([message.streak, message.title]);
      }
    }
  });

  it("캐릭터마다 구간 수만큼 문구가 있고, 큰 제목에는 {c}장이 들어 있다", () => {
    for (const rows of Object.values(STREAK_MESSAGES)) {
      expect(rows).toHaveLength(TIER_MIN_DAYS.length);
      for (const [, title] of rows) expect(title).toContain("{c}장");
    }
  });

  it("아이콘 선택값이 없으면 펭귄", () => {
    expect(streakMessage(null, 5).character).toBe("penguin");
    expect(streakMessage(undefined, 0).character).toBe("penguin");
  });

  it("0장 제목", () => {
    expect(NO_CARDS_TITLE).toBe("오늘은 카드가 먼저 퇴근했어요");
  });
});
