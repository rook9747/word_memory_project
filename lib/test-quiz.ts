// Test(객관식 시험): 문제 만들기 · 보기 고르기 · 채점 (화면과 분리한 순수 함수)
import { TEST_CHOICES, TEST_DIRECTIONS, type TestDirection } from "@/lib/constants";

export type TestCard = { id: string; front: string; back: string };

export type TestQuestion = {
  cardId: string;
  direction: TestDirection;
  /** 문제로 보여 줄 글자 (뜻 → 단어면 뜻, 단어 → 뜻이면 단어) */
  prompt: string;
  /** 보기 (최대 TEST_CHOICES개) */
  choices: string[];
  answerIndex: number;
};

/** 화면에서 같은 글자로 보이는지 비교할 값 */
function textKey(text: string): string {
  return text.replace(/\s+/g, " ").trim().toLowerCase();
}

type Side = "front" | "back";

/** 문제 글자별로 정답이 될 수 있는 답 글자 모음 (같은 단어·같은 뜻 카드가 여러 장일 수 있어서) */
function answersByPrompt(cards: readonly TestCard[], promptSide: Side, answerSide: Side): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const card of cards) {
    const promptKey = textKey(card[promptSide]);
    const answers = map.get(promptKey) ?? new Set<string>();
    answers.add(textKey(card[answerSide]));
    map.set(promptKey, answers);
  }
  return map;
}

/**
 * 문제 카드마다 방향을 무작위로 정하고 덱 전체에서 오답 보기를 고른다.
 * 정답과 같은 글자, 그리고 문제 글자가 같은 다른 카드의 답은 오답으로 쓰지 않는다 (정답이 둘로 보이지 않게).
 * random을 받아 테스트할 수 있게 한다.
 */
export function buildTestQuestions(
  questionCards: readonly TestCard[],
  deckCards: readonly TestCard[],
  random: () => number = Math.random,
): TestQuestion[] {
  const pool = [...deckCards];
  const correctAnswers: Record<TestDirection, Map<string, Set<string>>> = {
    meaning_to_word: answersByPrompt(deckCards, "back", "front"),
    word_to_meaning: answersByPrompt(deckCards, "front", "back"),
  };
  return questionCards.map((card) => {
    const direction = TEST_DIRECTIONS[Math.floor(random() * TEST_DIRECTIONS.length)];
    const answerSide: Side = direction === "meaning_to_word" ? "front" : "back";
    const promptSide: Side = direction === "meaning_to_word" ? "back" : "front";
    const used = new Set(correctAnswers[direction].get(textKey(card[promptSide])));
    used.add(textKey(card[answerSide]));
    const options = [{ text: card[answerSide], correct: true }];

    // 부분 셔플로 덱에서 겹치지 않게 무작위로 뽑는다
    for (let i = 0; i < pool.length && options.length < TEST_CHOICES; i += 1) {
      const j = i + Math.floor(random() * (pool.length - i));
      [pool[i], pool[j]] = [pool[j], pool[i]];
      const key = textKey(pool[i][answerSide]);
      if (!key || used.has(key)) continue;
      used.add(key);
      options.push({ text: pool[i][answerSide], correct: false });
    }

    for (let i = options.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    return {
      cardId: card.id,
      direction,
      prompt: card[promptSide],
      choices: options.map((option) => option.text),
      answerIndex: options.findIndex((option) => option.correct),
    };
  });
}

/** 고른 보기 번호 목록으로 맞힌 수를 센다 (안 푼 문제는 null) */
export function countCorrect(questions: readonly TestQuestion[], answers: readonly (number | null)[]): number {
  return questions.reduce((sum, question, index) => sum + (answers[index] === question.answerIndex ? 1 : 0), 0);
}
