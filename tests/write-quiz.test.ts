import { describe, expect, it } from "vitest";
import {
  afterQuestion,
  answerCandidates,
  buildAnswerIndex,
  diffAnswer,
  editDistance,
  gradeAnswer,
  hintLength,
  initialQueue,
  isAcceptedAnswer,
  letterHint,
  maskedExample,
  meaningItems,
  normalizeAnswer,
  listChapters,
  pickQuestionIds,
  primaryAnswer,
  resolveScope,
} from "@/lib/write-quiz";

const cards = [
  { id: "expense", front: "expense", back: "비용, 지출, 경비" },
  { id: "cost", front: "cost", back: "n. 비용; v. (비용이) 들다" },
  { id: "price", front: "price", back: "가격" },
  { id: "resume", front: "résumé", back: "n. 이력서" },
  { id: "lie", front: "lie (lay, lain)", back: "눕다" },
  { id: "the", front: "the", back: "그" },
];
const index = buildAnswerIndex(cards);
const card = (id: string) => cards.find((item) => item.id === id)!;

describe("정규화와 정답 후보", () => {
  it("대소문자·악센트 무시, 굽은 따옴표 → ', 하이픈 통일, 공백 정리", () => {
    expect(normalizeAnswer("  Don’t   Give–Up ")).toBe("don't give-up");
    expect(normalizeAnswer("Résumé")).toBe("resume");
    // 라틴 문자가 아닌 결합 부호(일본어 탁점)는 그대로
    expect(normalizeAnswer("が")).toBe("が");
  });

  it("앞면 전체, 괄호 생략형, / , ; 로 나눈 대안", () => {
    expect(answerCandidates("lie (lay, lain)")).toEqual(["lie (lay, lain)", "lie"]);
    expect(answerCandidates("color / colour")).toEqual(["color / colour", "color", "colour"]);
    expect(answerCandidates("do one's utmost")).toEqual(["do one's utmost"]);
    expect(primaryAnswer("lie (lay, lain)")).toBe("lie");
    expect(primaryAnswer("color / colour")).toBe("color");
  });

  it("Damerau 편집 거리: 인접 글자 바꿈은 1", () => {
    expect(editDistance("expence", "expense")).toBe(1);
    expect(editDistance("recieve", "receive")).toBe(1);
    expect(editDistance("form", "from")).toBe(1);
    expect(editDistance("abc", "abc")).toBe(0);
    expect(editDistance("", "abc")).toBe(3);
  });

  it("뜻 항목은 품사·괄호·띄어쓰기를 빼고 나눈다", () => {
    expect(meaningItems("n. 인터뷰, 면접; v. 인터뷰 하다")).toEqual(["인터뷰", "면접", "인터뷰하다"]);
  });
});

describe("채점", () => {
  it("정답: 대소문자·악센트·괄호 생략형", () => {
    expect(gradeAnswer("Resume", card("resume"), index)).toEqual({ kind: "correct" });
    expect(gradeAnswer("lie", card("lie"), index)).toEqual({ kind: "correct" });
    expect(isAcceptedAnswer(" EXPENSE ", "expense")).toBe(true);
    expect(isAcceptedAnswer("", "expense")).toBe(false);
  });

  it("빈 입력은 채점하지 않는다", () => {
    expect(gradeAnswer("   ", card("expense"), index)).toEqual({ kind: "empty" });
  });

  it("almost: 정답 4글자 이상이고 편집 거리 1", () => {
    expect(gradeAnswer("expence", card("expense"), index)).toEqual({ kind: "almost", answer: "expense" });
    expect(gradeAnswer("teh", card("the"), index)).toEqual({ kind: "wrong", answer: "the" });
    expect(gradeAnswer("expanse!", card("expense"), index)).toEqual({ kind: "wrong", answer: "expense" });
  });

  it("wrong_ime: 영문 정답에 한글 입력", () => {
    expect(gradeAnswer("ㄷ텐둣ㄷ", card("expense"), index)).toEqual({ kind: "wrong_ime" });
  });

  it("other_word: 뜻이 겹치는 같은 덱의 다른 단어는 첫 글자를 알려 준다", () => {
    expect(gradeAnswer("cost", card("expense"), index)).toEqual({ kind: "other_word", firstLetter: "e" });
    // 뜻이 겹치지 않으면 그냥 오답
    expect(gradeAnswer("price", card("expense"), index)).toEqual({ kind: "wrong", answer: "expense" });
  });
});

describe("글자 비교", () => {
  const kinds = (input: string, answer: string) => diffAnswer(input, answer).map((part) => `${part.kind}:${part.char}`);

  it("틀림 · 빠짐 · 남음을 나눈다", () => {
    expect(kinds("expence", "expense")).toEqual([
      "same:e",
      "same:x",
      "same:p",
      "same:e",
      "same:n",
      "wrong:c",
      "same:e",
    ]);
    expect(kinds("exense", "expense")).toContain("missing:p");
    expect(kinds("expensse", "expense").filter((part) => part.startsWith("extra"))).toEqual(["extra:s"]);
  });
});

describe("예문 힌트", () => {
  it("정답(변화형 포함)이 든 외국어 문장에서 그 단어만 가린다", () => {
    expect(maskedExample("Running a car is a big expense.\n차를 굴리는 데는 돈이 많이 든다.", "expense")).toBe(
      "Running a car is a big ____.",
    );
    expect(maskedExample("A crowd soon gathered.\n곧 군중이 모였다.", "gather")).toBe("A crowd soon ____.");
    expect(maskedExample("Send in your resume by tomorrow.", "résumé")).toBe("Send in your ____ by tomorrow.");
    expect(maskedExample("Never give up on your dreams.", "give up")).toBe("Never ____ on your dreams.");
  });

  it("정답이 든 문장이 없거나 예문이 없으면 null", () => {
    expect(maskedExample("She did her utmost.", "do one's utmost")).toBeNull();
    expect(maskedExample("", "expense")).toBeNull();
    expect(maskedExample(null, "expense")).toBeNull();
  });
});

describe("앞 글자 힌트", () => {
  it("누를 때마다 앞 글자 하나씩, 나머지는 _ (띄어쓰기는 그대로)", () => {
    expect(letterHint("expense", 0)).toBe("_______");
    expect(letterHint("expense", 2)).toBe("ex_____");
    expect(letterHint("give up", 5)).toBe("give u_");
    expect(hintLength("give up")).toBe(6);
  });
});

describe("문제 고르기와 순서", () => {
  const deck = [
    { id: "c", position: 2 },
    { id: "a", position: 0 },
    { id: "b", position: 1 },
    { id: "d", position: 3 },
  ];

  it("범위·순서·문제 수", () => {
    expect(pickQuestionIds(deck, new Set(), { scope: "all", count: null, order: "deck" })).toEqual(["a", "b", "c", "d"]);
    expect(pickQuestionIds(deck, new Set(), { scope: "all", count: 2, order: "deck" })).toEqual(["a", "b"]);
    expect(pickQuestionIds(deck, new Set(["d", "b"]), { scope: "starred", count: 10, order: "deck" })).toEqual(["b", "d"]);
    expect(pickQuestionIds(deck, new Set(), { scope: "starred", count: 10, order: "deck" })).toEqual([]);
    const shuffled = pickQuestionIds(deck, new Set(), { scope: "all", count: null, order: "shuffle" }, () => 0);
    expect([...shuffled].sort()).toEqual(["a", "b", "c", "d"]);
  });

  it("챕터 범위: 고른 챕터의 카드만, 기억한 챕터가 없으면 첫 챕터·챕터 없는 덱은 전체", () => {
    const chaptered = [
      { id: "a", position: 0, chapter: 1 },
      { id: "b", position: 1, chapter: 1 },
      { id: "c", position: 2, chapter: 2 },
      { id: "d", position: 3, chapter: 3 },
      { id: "e", position: 4, chapter: 2 },
    ];
    expect(pickQuestionIds(chaptered, new Set(), { scope: "chapter", chapter: 2, count: null, order: "deck" })).toEqual(["c", "e"]);
    expect(pickQuestionIds(chaptered, new Set(), { scope: "chapter", chapter: 9, count: null, order: "deck" })).toEqual([]);

    const chapters = listChapters(chaptered);
    expect(chapters).toEqual([
      { chapter: 1, count: 2 },
      { chapter: 2, count: 2 },
      { chapter: 3, count: 1 },
    ]);
    expect(listChapters([{ chapter: null }, { chapter: undefined }])).toEqual([]);
    expect(resolveScope({ scope: "chapter", chapter: 3 }, chapters)).toEqual({ scope: "chapter", chapter: 3 });
    expect(resolveScope({ scope: "chapter", chapter: 9 }, chapters)).toEqual({ scope: "chapter", chapter: 1 });
    expect(resolveScope({ scope: "chapter", chapter: null }, chapters)).toEqual({ scope: "chapter", chapter: 1 });
    expect(resolveScope({ scope: "chapter", chapter: 2 }, [])).toEqual({ scope: "all", chapter: null });
    expect(resolveScope({ scope: "starred", chapter: 2 }, chapters)).toEqual({ scope: "starred", chapter: null });
  });

  it("첫 시도에서 틀린 카드만 라운드 끝에 한 번 더", () => {
    const queue = initialQueue(["a", "b"]);
    const afterWrong = afterQuestion(queue, queue[0], false);
    expect(afterWrong).toEqual([...queue, { cardId: "a", retry: true }]);
    expect(afterQuestion(afterWrong, afterWrong[2], false)).toHaveLength(3);
    expect(afterQuestion(queue, queue[1], true)).toEqual(queue);
  });
});
