// 카드 예문 표시용: 줄바꿈으로 저장된 예문을 (원문, 번역) 묶음으로 나눈다
const HANGUL = /[가-힣]/g;
const LATIN = /[A-Za-z]/g;
const LATIN_WORD = /[A-Za-z]+(?:['’-][A-Za-z]+)*/g;

export type ExamplePair = { sentence: string; translation: string | null };

export function script(line: string): "latin" | "hangul" | "other" {
  const hangul = line.match(HANGUL)?.length ?? 0;
  const latin = line.match(LATIN)?.length ?? 0;
  if (latin === 0 && hangul === 0) return "other";
  return latin > hangul ? "latin" : "hangul";
}

/** 원문 앞뒤 번역을 묶은 결과 + 원래 번역이 먼저 적혀 있었는지 */
type OrderedPair = ExamplePair & { translationFirst: boolean };

function orderedPairs(example: string | null | undefined): OrderedPair[] {
  const lines = (example ?? "").split("\n").map((line) => line.trim()).filter(Boolean);
  const pairs: OrderedPair[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const current = script(lines[i]);
    const next = lines[i + 1];
    const nextScript = next !== undefined ? script(next) : "other";
    if (next !== undefined && current !== "other" && nextScript !== "other" && current !== nextScript) {
      pairs.push(
        current === "latin"
          ? { sentence: lines[i], translation: next, translationFirst: false }
          : { sentence: next, translation: lines[i], translationFirst: true },
      );
      i += 1;
    } else {
      pairs.push({ sentence: lines[i], translation: null, translationFirst: false });
    }
  }
  return pairs;
}

/** 영어 줄과 바로 앞·뒤 한국어 줄을 한 묶음으로. 번역이 먼저 적혀 있어도 원문을 앞에 둔다. 짝이 없으면 한 줄짜리 묶음 */
export function examplePairs(example: string | null | undefined): ExamplePair[] {
  return orderedPairs(example).map(({ sentence, translation }) => ({ sentence, translation }));
}

/** 대사·자막처럼 보이는 표시: "A? - B.", 말줄임, [자막] */
const DIALOG = / - |\.\.\.|…|^\[.*\]$/;

/**
 * 외우기 좋은 예문일수록 높은 점수: 번역 있음 · 사전식(원문이 먼저) · 표제어(변화형) 포함 · 4~15단어.
 * 대사형(번역이 먼저, " - ", "…")과 원문 없는 줄(한국어만·괄호 메모)은 낮게.
 */
export function exampleScore(pair: ExamplePair & { translationFirst?: boolean }, headword: string): number {
  const words = pair.sentence.match(LATIN_WORD) ?? [];
  let score = 0;
  if (pair.translation) score += 3;
  if (pair.translation && !pair.translationFirst) score += 2;
  if (words.some((word) => isHeadwordForm(word, headword))) score += 2;
  if (words.length >= 4 && words.length <= 15) score += 1;
  if (DIALOG.test(pair.sentence)) score -= 2;
  if (words.length === 0) score -= 3;
  return score;
}

/**
 * 예문을 점수 순으로 최대 max쌍만 남긴다(null이면 전부). 남긴 예문은 원래 순서대로, 원문 → 번역 순으로 적는다.
 * 점수가 같으면 앞에 있던 예문을 먼저 고른다.
 */
export function pickExamples(example: string | null | undefined, headword: string, max: number | null): string {
  const pairs = orderedPairs(example).map((pair, index) => ({ ...pair, index, score: exampleScore(pair, headword) }));
  const chosen =
    max === null
      ? pairs
      : [...pairs]
          .sort((a, b) => b.score - a.score || a.index - b.index)
          .slice(0, max)
          .sort((a, b) => a.index - b.index);
  return chosen.map((pair) => (pair.translation ? `${pair.sentence}\n${pair.translation}` : pair.sentence)).join("\n");
}

/** 표제어 변화형을 찾기 위한 어간: celebrity → celebrit(ies), boundary → boundar(ies), spike → spik(ed) */
function headwordStem(headword: string): string {
  const word = headword.trim().toLowerCase();
  return word.length >= 4 ? word.replace(/[ey]$/, "") : word;
}

/** 이 영어 단어가 표제어이거나 그 변화형인지 (불규칙 변화는 못 찾는다) */
export function isHeadwordForm(word: string, headword: string): boolean {
  const target = headword.trim().toLowerCase();
  const lower = word.toLowerCase();
  if (!target || target.includes(" ")) return lower === target;
  const stem = headwordStem(target);
  return lower === target || (stem.length >= 3 && lower.startsWith(stem));
}

/** 예문을 표제어 부분과 나머지로 나눈다 (강조 표시용, HTML을 쓰지 않는다) */
export function splitByHeadword(sentence: string, headword: string): { text: string; match: boolean }[] {
  const parts: { text: string; match: boolean }[] = [];
  let last = 0;
  for (const found of sentence.matchAll(LATIN_WORD)) {
    if (!isHeadwordForm(found[0], headword)) continue;
    if (found.index > last) parts.push({ text: sentence.slice(last, found.index), match: false });
    parts.push({ text: found[0], match: true });
    last = found.index + found[0].length;
  }
  if (last < sentence.length) parts.push({ text: sentence.slice(last), match: false });
  return parts;
}
