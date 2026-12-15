// 쓰기·받아쓰기: 채점 · 글자 비교 · 예문 가리기 · 힌트 · 문제 순서 (화면과 분리한 순수 함수)
import { ALMOST_MIN_LENGTH, type WriteOrder, type WriteScope } from "@/lib/constants";
import { examplePairs, isHeadwordForm } from "@/lib/examples";

const HANGUL = /[ㄱ-ㆎ가-힣]/;
const LATIN = /[A-Za-z]/;
const LATIN_WORD = /[A-Za-z]+(?:['-][A-Za-z]+)*/g;
const PARENS = /\([^)]*\)|\[[^\]]*\]|（[^）]*）/g;
const ALTERNATIVE_SEPARATOR = /[/,;]/;
const LETTER = /[\p{L}\p{N}]/u;

/** 라틴 문자의 악센트만 뺀다 (é → e). 일본어 탁점 같은 다른 문자의 결합 부호는 그대로 둔다 */
function foldAccents(text: string): string {
  return text.normalize("NFD").replace(/([A-Za-z])\p{M}+/gu, "$1").normalize("NFC");
}

/** 악센트·대소문자를 빼고 굽은 따옴표 → ', 여러 하이픈 → - (글자 수는 그대로) */
function foldText(text: string): string {
  return foldAccents(text)
    .toLowerCase()
    .replace(/[‘’‚‛′`´]/g, "'")
    .replace(/[‐‑‒–—―−﹣－]/g, "-");
}

/** 비교용 정규화: 대소문자·악센트 무시, 굽은 따옴표 → ', 하이픈 통일, 공백 정리 */
export function normalizeAnswer(text: string): string {
  return foldText(text).replace(/\s+/g, " ").trim();
}

/** 괄호를 뺀 앞면을 / , ; 로 나눈 대안들 (표시용 원래 모양) */
function alternatives(front: string): string[] {
  return front
    .replace(PARENS, " ")
    .split(ALTERNATIVE_SEPARATOR)
    .map((part) => part.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/** 정답 후보: 앞면 전체, 괄호 생략형(lie (lay, lain) → lie), 괄호 제거 후 / , ; 로 나눈 각 대안 */
export function answerCandidates(front: string): string[] {
  const withoutParens = front.replace(PARENS, " ");
  const all = [front, withoutParens, ...alternatives(front)].map(normalizeAnswer).filter(Boolean);
  return [...new Set(all)];
}

/** 힌트·발음에 쓰는 대표 정답: 괄호를 뺀 첫 대안 */
export function primaryAnswer(front: string): string {
  return alternatives(front)[0] ?? front.trim();
}

/** Damerau 편집 거리(인접 글자 바꿈을 1로 센다) */
export function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** 뜻 항목: , ; 줄바꿈으로 나누고 품사 표시(n. v. adj.)·괄호·띄어쓰기를 뺀다 */
export function meaningItems(back: string): string[] {
  return back
    .split(/[,;\n]/)
    .map((item) =>
      item
        .replace(/\([^)]*\)|\[[^\]]*\]|<[^>]*>/g, "")
        .replace(/^\s*(?:n|v|vt|vi|a|adj|adv|prep|conj|pron|int|interj|aux)\.\s*/i, "")
        .replace(/\s+/g, "")
        .toLowerCase(),
    )
    .filter(Boolean);
}

export type QuizCard = { id: string; front: string; back: string };

/** 같은 덱의 정답 → 카드들 (다른 단어(other_word) 판정용) */
export type DeckAnswerIndex = Map<string, { id: string; items: string[] }[]>;

export function buildAnswerIndex(cards: readonly QuizCard[]): DeckAnswerIndex {
  const index: DeckAnswerIndex = new Map();
  for (const card of cards) {
    const entry = { id: card.id, items: meaningItems(card.back) };
    for (const candidate of answerCandidates(card.front)) index.set(candidate, [...(index.get(candidate) ?? []), entry]);
  }
  return index;
}

export type GradeResult =
  | { kind: "empty" }
  | { kind: "correct" }
  /** 정답은 영문인데 한글이 입력됨: 오답이 아니라 다시 입력 */
  | { kind: "wrong_ime" }
  /** 뜻이 겹치는 같은 덱의 다른 단어: 오답이 아니라 첫 글자를 알려 주고 다시 입력 */
  | { kind: "other_word"; firstLetter: string }
  /** 철자 1글자 차이: 오답이지만 '정답으로 인정' 가능 */
  | { kind: "almost"; answer: string }
  | { kind: "wrong"; answer: string };

export function gradeAnswer(input: string, card: QuizCard, index: DeckAnswerIndex): GradeResult {
  const given = normalizeAnswer(input);
  if (!given) return { kind: "empty" };
  const candidates = answerCandidates(card.front);
  if (candidates.includes(given)) return { kind: "correct" };

  const primary = primaryAnswer(card.front);
  if (LATIN.test(primary) && !HANGUL.test(primary) && HANGUL.test(given)) return { kind: "wrong_ime" };

  const items = meaningItems(card.back);
  const others = (index.get(given) ?? []).filter((other) => other.id !== card.id);
  if (others.some((other) => other.items.some((item) => items.includes(item)))) {
    return { kind: "other_word", firstLetter: [...primary].find((ch) => LETTER.test(ch)) ?? primary.charAt(0) };
  }

  let nearest = candidates[0] ?? "";
  let distance = Number.POSITIVE_INFINITY;
  for (const candidate of candidates) {
    const next = editDistance(given, candidate);
    if (next < distance) [nearest, distance] = [candidate, next];
  }
  if (distance === 1 && nearest.length >= ALMOST_MIN_LENGTH) return { kind: "almost", answer: nearest };
  return { kind: "wrong", answer: nearest };
}

/** 정답으로 받아 줄 입력인지 (따라 쓰기 확인용) */
export function isAcceptedAnswer(input: string, front: string): boolean {
  const given = normalizeAnswer(input);
  return given !== "" && answerCandidates(front).includes(given);
}

export type DiffPart = { kind: "same" | "wrong" | "missing" | "extra"; char: string };

/**
 * 내 답과 정답을 글자 단위로 맞춰 본다(둘 다 정규화한 뒤).
 * wrong: 다른 글자(내 답의 글자), missing: 정답에만 있는 글자, extra: 내 답에만 있는 글자
 */
export function diffAnswer(input: string, answer: string): DiffPart[] {
  const a = [...normalizeAnswer(input)];
  const b = [...normalizeAnswer(answer)];
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  const parts: DiffPart[] = [];
  let i = a.length;
  let j = b.length;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) {
      parts.push({ kind: a[i - 1] === b[j - 1] ? "same" : "wrong", char: a[i - 1] });
      i -= 1;
      j -= 1;
    } else if (j > 0 && d[i][j] === d[i][j - 1] + 1) {
      parts.push({ kind: "missing", char: b[j - 1] });
      j -= 1;
    } else {
      parts.push({ kind: "extra", char: a[i - 1] });
      i -= 1;
    }
  }
  return parts.reverse();
}

/** 글자마다 접은 같은 길이의 문자열 (원문 위치를 그대로 쓰기 위해) */
function foldPerChar(text: string): string {
  const folded = [...text].map((ch) => foldText(ch) || ch).join("");
  return folded.length === text.length ? folded : text.toLowerCase();
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** 문장에서 정답(변화형 포함)을 ____로 가린다. 가린 곳이 없으면 그대로 돌려준다 */
function maskSentence(sentence: string, answers: readonly string[]): string {
  const folded = foldPerChar(sentence);
  const ranges: [number, number][] = [];
  for (const answer of answers) {
    const target = foldText(answer);
    if (!LATIN.test(target)) {
      // 라틴 문자가 아닌 정답(일본어 등)은 그대로 찾는다
      for (let at = folded.indexOf(target); target && at >= 0; at = folded.indexOf(target, at + target.length)) {
        ranges.push([at, at + target.length]);
      }
    } else if (target.includes(" ")) {
      // 여러 단어 정답은 구 전체가 있을 때만 (앞뒤가 글자가 아닐 때)
      const pattern = new RegExp(`(^|[^A-Za-z])(${target.split(" ").map(escapeRegExp).join("\\s+")})(?![A-Za-z])`, "g");
      for (const found of folded.matchAll(pattern)) {
        const start = found.index + found[1].length;
        ranges.push([start, start + found[2].length]);
      }
    } else {
      for (const found of folded.matchAll(LATIN_WORD)) {
        if (isHeadwordForm(found[0], target)) ranges.push([found.index, found.index + found[0].length]);
      }
    }
  }
  if (ranges.length === 0) return sentence;
  ranges.sort((x, y) => x[0] - y[0]);
  let result = "";
  let last = 0;
  for (const [start, end] of ranges) {
    if (start < last) continue;
    result += `${sentence.slice(last, start)}____`;
    last = end;
  }
  return result + sentence.slice(last);
}

/** 예문 힌트: 정답 단어가 든 외국어 문장 하나에서 그 단어만 ____로 가린다. 없으면 null */
export function maskedExample(example: string | null | undefined, front: string): string | null {
  const answers = alternatives(front);
  if (answers.length === 0) return null;
  for (const pair of examplePairs(example)) {
    const masked = maskSentence(pair.sentence, answers);
    if (masked !== pair.sentence) return masked;
  }
  return null;
}

/** 힌트로 공개할 수 있는 글자 수 (띄어쓰기·기호 제외) */
export function hintLength(answer: string): number {
  return [...answer].filter((ch) => LETTER.test(ch)).length;
}

/** 앞 글자 힌트: 앞에서부터 revealed개 글자만 보이고 나머지 글자는 _ (띄어쓰기·기호는 그대로) */
export function letterHint(answer: string, revealed: number): string {
  let shown = 0;
  return [...answer]
    .map((ch) => {
      if (!LETTER.test(ch)) return ch;
      shown += 1;
      return shown <= revealed ? ch : "_";
    })
    .join("");
}

export type QuestionSettings = { scope: WriteScope; chapter?: number | null; count: number | null; order: WriteOrder };

export type ChapterCount = { chapter: number; count: number };

/** 덱의 챕터 목록 (번호 순, 챕터마다 카드 수). 챕터로 묶이지 않은 덱은 빈 배열 */
export function listChapters(cards: readonly { chapter?: number | null }[]): ChapterCount[] {
  const counts = new Map<number, number>();
  for (const card of cards) {
    if (card.chapter != null) counts.set(card.chapter, (counts.get(card.chapter) ?? 0) + 1);
  }
  return [...counts].sort(([a], [b]) => a - b).map(([chapter, count]) => ({ chapter, count }));
}

/** 기억해 둔 범위를 지금 덱에 맞춘다: 챕터가 없는 덱이면 전체, 덱에 없는 챕터 번호면 첫 챕터 */
export function resolveScope(
  settings: { scope: WriteScope; chapter: number | null },
  chapters: readonly ChapterCount[],
): { scope: WriteScope; chapter: number | null } {
  if (settings.scope !== "chapter") return { scope: settings.scope, chapter: null };
  if (chapters.length === 0) return { scope: "all", chapter: null };
  const exists = chapters.some((item) => item.chapter === settings.chapter);
  return { scope: "chapter", chapter: exists ? settings.chapter : chapters[0].chapter };
}

/** 범위·순서·문제 수로 낼 카드 id를 고른다 (섞기는 random을 받아 테스트할 수 있게) */
export function pickQuestionIds(
  cards: readonly { id: string; position: number; chapter?: number | null }[],
  starredIds: ReadonlySet<string>,
  settings: QuestionSettings,
  random: () => number = Math.random,
): string[] {
  const pool = cards.filter((card) =>
    settings.scope === "starred"
      ? starredIds.has(card.id)
      : settings.scope === "chapter"
        ? card.chapter === settings.chapter
        : true,
  );
  const ordered = [...pool];
  if (settings.order === "shuffle") {
    for (let i = ordered.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
    }
  } else {
    ordered.sort((a, b) => a.position - b.position);
  }
  return ordered.slice(0, settings.count ?? ordered.length).map((card) => card.id);
}

export type QueueEntry = { cardId: string; retry: boolean };

export const initialQueue = (ids: readonly string[]): QueueEntry[] => ids.map((cardId) => ({ cardId, retry: false }));

/** 한 문제를 끝냈을 때: 첫 시도에서 틀린 카드는 라운드 끝에 한 번 더 (다시 푼 문제는 또 넣지 않는다) */
export function afterQuestion(queue: readonly QueueEntry[], entry: QueueEntry, firstAttemptCorrect: boolean): QueueEntry[] {
  return entry.retry || firstAttemptCorrect ? [...queue] : [...queue, { cardId: entry.cardId, retry: true }];
}
