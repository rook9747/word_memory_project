// 한 필드 안에 섞인 뜻과 예문 나누기. 텍스트로 바꾸기 전 HTML에서 줄·빈 줄·강조 표시를 함께 읽는다.
import { cleanField } from "@/lib/import/apkg/clean";
import { isHeadwordForm } from "@/lib/examples";

export type SplitResult = {
  meaning: string;
  example: string;
  /** 예문을 나눴는지 */
  split: boolean;
  /** 판정이 애매해 원래 텍스트를 뜻에 둔 경우 */
  needsReview: boolean;
  /** 뜻을 찾은 쪽 (나누지 않았으면 null) */
  side: MeaningSide | null;
};

/** 뜻이 놓인 쪽: 맨 아래 · 맨 위 */
export type MeaningSide = "end" | "start";

export type SplitOptions = {
  langFront: string;
  langBack: string;
  /** 카드 단어: 이 단어가 들어간 짧은 영어 구(예: building materials)도 예문으로 본다 */
  headword?: string;
  /** 뜻을 찾아볼 쪽과 순서 (기본: 맨 아래 → 맨 위). 한 쪽만 주면 그쪽에서만 찾는다 */
  sides?: readonly MeaningSide[];
};

type Line = { text: string; marked: boolean };
/**
 * foreign: 앞면(영어) 문장·구 / nativeSentence: 한국어 문장 / nativeShort: 짧은 한국어
 * nativeList: 쉼표·대괄호가 있는 짧은 한국어(뜻 목록처럼 보임) / note: 줄 전체가 괄호인 메모 / other: 그 밖
 */
type Kind = "foreign" | "nativeSentence" | "nativeShort" | "nativeList" | "note" | "other";

/** 줄을 바꾸는 태그: <br>과 블록 요소 */
const LINE_TOKEN = /<br\s*\/?>|<\/?(?:div|p|li|tr|h[1-6]|ul|ol|table|blockquote|dl|dt|dd)\b[^>]*>/gi;
/** 예문 속 표제어를 굵게·강조한 표시 (진단: strong 2,593·b 1,003회) */
const HIGHLIGHT = /<(strong|b|em|u|mark)\b[^>]*>/i;
const HANGUL = /[가-힣]/g;
const LATIN_WORD = /[A-Za-z]+(?:['’-][A-Za-z]+)*/g;
const LATIN_LETTER = /[A-Za-z]/g;
const SENTENCE_END = /[.?!。？！…]["'”’)\]]*$/;
/** "서류철 , 컴퓨터 파일", "소위[이른바] …라는" 같은 뜻 목록 표시 */
const MEANING_LIST = /[,，;[\]]/;
const BRACKETS: Record<string, string> = { "(": ")", "[": "]", "{": "}", "（": "）" };

/**
 * HTML을 화면에 보이는 줄로 나눈다(줄마다 강조 표시 여부 포함). null은 빈 줄:
 * 덱을 만든 사람이 예문 묶음과 뜻을 빈 줄로 나눈 표시다. 브라우저처럼 블록 경계는 내용이 있을 때만 줄을 바꾸고,
 * <br>은 늘 줄을 바꾼다(<div><br></div>, <br><br>이 빈 줄).
 */
function visualLines(html: string): (Line | null)[] {
  const source = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "");
  const out: (Line | null)[] = [];
  const push = (raw: string) => {
    const texts = cleanField(raw).text.split("\n").filter(Boolean);
    if (texts.length === 0) out.push(null);
    const marked = HIGHLIGHT.test(raw);
    for (const text of texts) out.push({ text, marked });
  };
  let current = "";
  let last = 0;
  for (const token of source.matchAll(LINE_TOKEN)) {
    current += source.slice(last, token.index);
    last = token.index + token[0].length;
    if (/^<br/i.test(token[0]) || cleanField(current).text) push(current);
    current = "";
  }
  current += source.slice(last);
  if (cleanField(current).text) push(current);
  return out;
}

/** 빈 줄을 뺀 줄 목록과, 줄마다 몇 번째 덩어리(빈 줄로 나뉜 묶음)인지 */
function linesWithBlocks(html: string): { lines: Line[]; blocks: number[] } {
  const lines: Line[] = [];
  const blocks: number[] = [];
  let block = 0;
  for (const line of visualLines(html)) {
    if (line === null) {
      if (lines.length > 0 && blocks.at(-1) === block) block += 1;
      continue;
    }
    lines.push(line);
    blocks.push(block);
  }
  return { lines, blocks };
}

export function htmlLines(html: string): Line[] {
  return linesWithBlocks(html).lines;
}

function count(text: string, pattern: RegExp): number {
  return text.match(pattern)?.length ?? 0;
}

/** (=immediate), (…로 외우면 될듯?), [명사 앞에만 씀] 처럼 줄 전체가 괄호 한 쌍으로 싸인 메모. "(나쁜 일을) 저지르다"는 아님 */
function isNoteLine(text: string): boolean {
  const open = text[0];
  const close = BRACKETS[open];
  if (!close || !text.endsWith(close)) return false;
  let depth = 0;
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === open) depth += 1;
    else if (text[i] === close) {
      depth -= 1;
      if (depth === 0) return i === text.length - 1;
    }
  }
  return false;
}

/** 표제어나 그 변화형(celebrities, boundaries)이 들어 있는지 */
function hasHeadword(text: string, headword: string): boolean {
  const word = headword.trim();
  if (word.length < 3) return false;
  if (text.toLowerCase().includes(word.toLowerCase())) return true;
  return (text.match(LATIN_WORD) ?? []).some((token) => isHeadwordForm(token, word));
}

export function classify(line: Line, headword = ""): Kind {
  const hangul = count(line.text, HANGUL);
  const latinWords = count(line.text, LATIN_WORD);
  const latinDominant = count(line.text, LATIN_LETTER) > hangul;
  const sentence = SENTENCE_END.test(line.text);
  // 괄호 메모. 단 [And their opponent!]처럼 괄호 안이 영어 문장이면 자막 예문으로 본다
  if (isNoteLine(line.text) && !(latinDominant && SENTENCE_END.test(line.text.slice(1, -1).trim()))) return "note";
  if (latinDominant && (line.marked || latinWords >= 3 || (sentence && latinWords >= 1) || hasHeadword(line.text, headword))) {
    return "foreign";
  }
  if (hangul > 0) return sentence ? "nativeSentence" : MEANING_LIST.test(line.text) ? "nativeList" : "nativeShort";
  return "other";
}

const isNative = (kind: Kind) => kind === "nativeSentence" || kind === "nativeShort" || kind === "nativeList";
const isMeaningLike = (kind: Kind) => kind === "nativeShort" || kind === "nativeList" || kind === "other" || kind === "note";

/**
 * 앞에서부터 i줄이 예문 묶음으로만 이루어질 수 있는지.
 * 묶음: (영어, 번역) 또는 (번역 문장, 영어) 한 쌍 · 번역 없는 영어 한 줄 · 영어 없는 한국어 문장 한 줄 · 괄호 메모 한 줄
 * 번역이 앞에 오는 쌍은 번역이 뜻 목록처럼 보이지 않을 때만 인정한다("서류철 , 컴퓨터 파일"을 다음 영어와 묶지 않도록)
 */
function pairablePrefixes(kinds: readonly Kind[]): boolean[] {
  const ok = new Array<boolean>(kinds.length + 1).fill(false);
  ok[0] = true;
  for (let i = 1; i <= kinds.length; i += 1) {
    const last = kinds[i - 1];
    if (ok[i - 1] && (last === "foreign" || last === "nativeSentence" || last === "note")) ok[i] = true;
    if (i >= 2 && ok[i - 2]) {
      const first = kinds[i - 2];
      if ((first === "foreign" && isNative(last)) || ((first === "nativeSentence" || first === "nativeShort") && last === "foreign")) ok[i] = true;
    }
  }
  return ok;
}

/** 뒤쪽 뜻 줄 수: 앞부분이 예문 묶음으로 나뉘고 남은 뒷부분이 모두 뜻 같은 줄이 되는, 가장 짧은 뜻 */
function trailingMeaningCount(kinds: readonly Kind[]): number | null {
  const ok = pairablePrefixes(kinds);
  let start = kinds.length;
  while (start > 0 && isMeaningLike(kinds[start - 1])) start -= 1;
  for (let k = kinds.length - 1; k >= start; k -= 1) {
    if (!ok[k]) continue;
    // 메모만 남았는데 바로 앞이 뜻 목록("소유물 , 소지품")이면 그 줄도 뜻 (앞 영어의 번역으로 묶지 않는다)
    let cut = k;
    while (cut > start && kinds.slice(cut).every((kind) => kind === "note") && kinds[cut - 1] === "nativeList" && ok[cut - 1]) cut -= 1;
    return kinds.length - cut;
  }
  return null;
}

/**
 * 덩어리로 본 뒤쪽 뜻 줄 수: 마지막 덩어리에 영어 예문이 없고(뜻 같은 줄만), 나머지 덩어리마다 영어 예문이 있을 때.
 * 덩어리가 하나뿐이거나 뜻 덩어리가 가운데 끼면 null
 */
function blockMeaningCount(kinds: readonly Kind[], blocks: readonly number[]): number | null {
  const lastBlock = blocks.at(-1) ?? 0;
  if (lastBlock === 0) return null;
  const hasForeign = new Array<boolean>(lastBlock + 1).fill(false);
  kinds.forEach((kind, i) => {
    if (kind === "foreign") hasForeign[blocks[i]] = true;
  });
  if (hasForeign[lastBlock] || hasForeign.slice(0, lastBlock).includes(false)) return null;
  const meaning = kinds.filter((_, i) => blocks[i] === lastBlock);
  return meaning.every(isMeaningLike) ? meaning.length : null;
}

/**
 * 한쪽(뒤쪽)에서 찾은 뜻 줄 수. 덩어리 규칙이 되면 그것을 쓴다(덱을 만든 사람이 나눈 구조라 여러 줄 뜻도 온전히 남는다).
 * 안 되면 줄 규칙을 쓴다.
 */
function sideMeaningCount(kinds: readonly Kind[], blocks: readonly number[]): number | null {
  return blockMeaningCount(kinds, blocks) ?? trailingMeaningCount(kinds);
}

const unchanged = (html: string, needsReview: boolean): SplitResult => ({
  meaning: cleanField(html).text,
  example: "",
  split: false,
  needsReview,
  side: null,
});

/**
 * 뜻 필드 HTML → 뜻·예문.
 * - 구조: 표제어가 굵게 표시된 줄은 예문. 빈 줄로 나뉜 덩어리 중 영어 예문이 없는 끝 덩어리는 뜻.
 * - 줄 규칙(영어→한국어 덱만): 문장 부호로 끝나거나 영어 단어가 3개 이상이거나 표제어가 든 영어 줄은 예문.
 *   예문 구역은 (영어, 번역) 또는 (번역, 영어) 쌍으로 나누고, 끝(또는 앞)에 남는 문장 부호 없는 짧은 한국어 줄이 뜻.
 * - options.sides 순서대로 맨 아래·맨 위를 본다. 나눌 수 없거나 뜻 줄이 없으면 원래 텍스트를 뜻에 두고 '확인 필요'로 표시한다.
 */
export function splitMeaningAndExamples(html: string, options: SplitOptions): SplitResult {
  const { lines, blocks } = linesWithBlocks(html);
  if (lines.length < 2) return unchanged(html, false);
  const sides = options.sides ?? (["end", "start"] as const);
  const join = (part: Line[]) => part.map((line) => line.text).join("\n");

  if (!(options.langFront === "en" && options.langBack === "ko")) {
    // 다른 언어 조합: 구조(강조 표시)로만 나눈다. 뜻이 예문 사이에 끼면 확인 필요
    const marked = lines.map((line) => line.marked);
    if (!marked.some(Boolean)) return unchanged(html, false);
    const meaning = lines.filter((line) => !line.marked);
    if (meaning.length === 0) return unchanged(html, true);
    const first = marked.indexOf(true);
    const last = marked.lastIndexOf(true);
    const meaningIndexes = marked.flatMap((value, index) => (value ? [] : [index]));
    const side: MeaningSide | null = meaningIndexes.every((index) => index > last)
      ? "end"
      : meaningIndexes.every((index) => index < first)
        ? "start"
        : null;
    if (side === null || !sides.includes(side)) return unchanged(html, true);
    return { meaning: join(meaning), example: join(lines.filter((line) => line.marked)), split: true, needsReview: false, side };
  }

  const kinds = lines.map((line) => classify(line, options.headword));
  if (!kinds.includes("foreign")) return unchanged(html, false);

  for (const side of sides) {
    // 맨 위는 뒤집어서 같은 규칙으로 본다
    const count =
      side === "end"
        ? sideMeaningCount(kinds, blocks)
        : sideMeaningCount([...kinds].reverse(), blocks.map((block) => (blocks.at(-1) ?? 0) - block).reverse());
    if (count === null) continue;
    const cut = side === "end" ? lines.length - count : count;
    const [meaning, example] = side === "end" ? [lines.slice(cut), lines.slice(0, cut)] : [lines.slice(0, cut), lines.slice(cut)];
    return { meaning: join(meaning), example: join(example), split: true, needsReview: false, side };
  }
  return unchanged(html, true);
}
