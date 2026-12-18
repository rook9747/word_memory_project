// 고른 덱·필드 매핑으로 '가져올 행'(단어·뜻·예문·메모)을 만든다. 기존 미리보기·저장을 그대로 쓰기 위한 형식.
import { APKG_DEFAULT_EXAMPLE_LIMIT, MEANING_DETECT_SAMPLE } from "@/lib/constants";
import { examplePairs, pickExamples, script } from "@/lib/examples";
import { formatNumber } from "@/lib/format";
import type { ColumnMapping } from "@/lib/import/parse";
import { type MeaningSide, splitMeaningAndExamples } from "@/lib/import/apkg/split";
import type { ApkgParsed, ApkgSelection, FieldRole } from "@/lib/import/apkg/types";
import { t } from "@/lib/i18n";

/** 만든 행의 열 순서 */
export const APKG_ROW_MAPPING: ColumnMapping = { front: 0, back: 1, example: 2, note: 3 };

export const FIELD_ROLE_LABELS: Record<FieldRole, string> = {
  front: t("단어"),
  back: t("뜻"),
  example: t("예문"),
  exampleTranslation: t("예문 뜻"),
  note: t("메모"),
  none: t("사용 안 함"),
};

/** 필드 이름으로 역할 추정 (앞면·뒷면은 한국어판 Anki의 Front·Back 이름) */
const NAME_ALIASES: Partial<Record<FieldRole, readonly string[]>> = {
  front: ["front", "word", "expression", t("단어"), t("앞면")],
  back: ["back", "meaning", "definition", t("뜻"), t("의미"), t("뒷면")],
  example: ["example", "examples", "sentence", "sentences", t("예문")],
  // '해석'·'translation'만으로는 단어 뜻이나 메모일 수 있어 넣지 않는다 (그런 필드는 내용으로 감지)
  exampleTranslation: [t("예문뜻"), t("예문해석"), t("예문번역"), "sentencetranslation", "exampletranslation", "sentencemeaning", "examplemeaning"],
};

const normalizeName = (name: string) => name.trim().toLowerCase().replace(/\s+/g, "");

/** 이름으로 못 정했을 때 단어·뜻으로 자동 지정하지 않을 필드 (번호·이미지·소리) */
const NOT_TEXT_FIELD = /^(id|guid|no|number)$|image|picture|audio|sound/;

/**
 * 필드 이름으로 기본 매핑을 정한다. 단어·뜻은 한 필드만.
 * 이름으로 단어·뜻을 정할 수 없으면 앞에서부터 비어 있는 필드(번호·이미지·소리 필드 제외)를 1번째 → 단어, 그다음 → 뜻으로 둔다.
 */
export function guessRoles(fieldNames: readonly string[]): FieldRole[] {
  const roles: FieldRole[] = fieldNames.map(() => "none");
  fieldNames.forEach((name, index) => {
    const normalized = normalizeName(name);
    for (const role of ["front", "back", "example", "exampleTranslation"] as const) {
      if (!NAME_ALIASES[role]?.includes(normalized)) continue;
      if (role === "example" || role === "exampleTranslation" || !roles.includes(role)) roles[index] = role;
      break;
    }
  });
  for (const role of ["front", "back"] as const) {
    if (roles.includes(role)) continue;
    const free = roles.findIndex((current, index) => current === "none" && !NOT_TEXT_FIELD.test(normalizeName(fieldNames[index])));
    if (free >= 0) roles[free] = role;
  }
  return roles;
}

/** 단어·뜻은 한 필드만: 한 필드를 단어(또는 뜻)로 고르면 같은 역할이던 다른 필드는 사용 안 함으로 */
export function setFieldRole(roles: readonly FieldRole[], index: number, role: FieldRole): FieldRole[] {
  return roles.map((current, i) => {
    if (i === index) return role;
    if ((role === "front" || role === "back") && current === role) return "none";
    return current;
  });
}

export type LangPair = { langFront: string; langBack: string };

/** 뜻 필드 안에 예문이 섞인 노트가 있는지 (있으면 분리 스위치를 켠 채로 시작) */
export function detectMixedExamples(
  parsed: ApkgParsed,
  mappings: Record<string, FieldRole[]>,
  langs: LangPair,
): boolean {
  return parsed.notes.some((note) => {
    const roles = mappings[note.notetypeId] ?? [];
    const backIndex = roles.indexOf("back");
    if (backIndex < 0 || !note.html[backIndex]) return false;
    const headword = note.fields[roles.indexOf("front")] ?? "";
    return splitMeaningAndExamples(note.html[backIndex], { ...langs, headword }).split;
  });
}

const nonEmptyLines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

/** 예문 뜻 필드처럼 보이는지: 예문과 줄 수가 같고, 줄마다 예문과 다른 문자(영어 ↔ 한글)로 적혀 있다 */
function looksLikeTranslation(example: string, candidate: string): boolean {
  const sentences = nonEmptyLines(example);
  const translations = nonEmptyLines(candidate);
  return (
    sentences.length > 0 &&
    sentences.length === translations.length &&
    sentences.every((sentence, i) => script(sentence) !== script(translations[i]))
  );
}

/**
 * 이름으로 못 찾은 예문 뜻 필드를 내용으로 찾는다: 노트 타입마다 예문이 있는 노트 대부분에서
 * 예문과 줄 수가 같고 다른 문자로 적힌 '사용 안 함' 필드 하나를 예문 뜻으로 둔다.
 */
export function detectExampleTranslations(
  parsed: ApkgParsed,
  mappings: Record<string, FieldRole[]>,
): Record<string, FieldRole[]> {
  const result = { ...mappings };
  for (const type of parsed.notetypes) {
    const roles = mappings[type.id] ?? [];
    if (!roles.includes("example") || roles.includes("exampleTranslation")) continue;
    const candidates = roles.flatMap((role, index) => (role === "none" ? [index] : []));
    const filled = new Map<number, number>();
    const matched = new Map<number, number>();
    let withExample = 0;
    for (const note of parsed.notes) {
      if (withExample >= MEANING_DETECT_SAMPLE) break;
      if (note.notetypeId !== type.id) continue;
      const example = roles.flatMap((role, index) => (role === "example" && note.fields[index] ? [note.fields[index]] : [])).join("\n");
      if (!example) continue;
      withExample += 1;
      for (const index of candidates) {
        if (!note.fields[index]) continue;
        filled.set(index, (filled.get(index) ?? 0) + 1);
        if (looksLikeTranslation(example, note.fields[index])) matched.set(index, (matched.get(index) ?? 0) + 1);
      }
    }
    let best = -1;
    for (const index of candidates) {
      const count = matched.get(index) ?? 0;
      // 예문이 있는 노트의 절반 이상, 값이 있는 노트의 80% 이상에서 맞아야 한다
      if (count === 0 || count < withExample * 0.5 || count < (filled.get(index) ?? 0) * 0.8) continue;
      if (best < 0 || count > (matched.get(best) ?? 0)) best = index;
    }
    if (best >= 0) result[type.id] = roles.map((role, index) => (index === best ? "exampleTranslation" : role));
  }
  return result;
}

/** 예문과 예문 뜻을 묶는다: 줄 수가 같으면 한 줄씩 번갈아(원문 → 뜻), 다르면 예문 뒤에 뜻을 이어 붙인다 */
export function attachTranslations(example: string, translation: string): string {
  const translations = nonEmptyLines(translation);
  if (translations.length === 0) return example;
  const sentences = nonEmptyLines(example);
  if (sentences.length === translations.length) return sentences.flatMap((sentence, i) => [sentence, translations[i]]).join("\n");
  return [...sentences, ...translations].join("\n");
}

export function defaultSelection(parsed: ApkgParsed, langs: LangPair = { langFront: "en", langBack: "ko" }): ApkgSelection {
  const mappings = detectExampleTranslations(
    parsed,
    Object.fromEntries(parsed.notetypes.map((type) => [type.id, guessRoles(type.fields)])),
  );
  return {
    deckIds: new Set(parsed.decks.map((deck) => deck.id)),
    mappings,
    tagsToNote: false,
    splitExamples: detectMixedExamples(parsed, mappings, langs),
    meaningPosition: "auto",
    maxExamples: APKG_DEFAULT_EXAMPLE_LIMIT,
    skipReview: false,
  };
}

/** 예문 고르기(B안)는 원문·번역을 짝지을 수 있는 영어→한국어 덱에서만 */
export const canPickExamples = (langs: LangPair) => langs.langFront === "en" && langs.langBack === "ko";

/**
 * 덱 전체에서 뜻이 주로 어느 쪽에 있는지 감지한다: 맨 아래에서만 나뉘는 노트와 맨 위에서만 나뉘는 노트 수를 비교.
 * 큰 덱에서도 빠르도록 앞쪽 노트 일부만 본다.
 */
export function detectMeaningSide(
  parsed: ApkgParsed,
  selection: Pick<ApkgSelection, "deckIds" | "mappings">,
  langs: LangPair,
): { side: MeaningSide; end: number; start: number } {
  let end = 0;
  let start = 0;
  let seen = 0;
  for (const note of parsed.notes) {
    if (seen >= MEANING_DETECT_SAMPLE) break;
    if (!selection.deckIds.has(note.deckId) || note.cloze) continue;
    const roles = selection.mappings[note.notetypeId] ?? [];
    const html = note.html[roles.indexOf("back")];
    if (!html) continue;
    const headword = note.fields[roles.indexOf("front")] ?? "";
    const atEnd = splitMeaningAndExamples(html, { ...langs, headword, sides: ["end"] }).split;
    const atStart = splitMeaningAndExamples(html, { ...langs, headword, sides: ["start"] }).split;
    if (!atEnd && !atStart) continue;
    seen += 1;
    if (atEnd && !atStart) end += 1;
    else if (atStart && !atEnd) start += 1;
  }
  return { side: start > end ? "start" : "end", end, start };
}

export type ApkgRows = {
  /** [단어, 뜻, 예문, 메모] */
  rows: string[][];
  /** rows와 같은 순서의 Anki 덱 id */
  deckIds: string[];
  /** rows와 같은 순서: 예문을 나눈 행 / 확인이 필요한 행 */
  splitFlags: boolean[];
  reviewFlags: boolean[];
  clozeSkipped: number;
  mediaRemoved: number;
  /** 확인 필요라서 뺀 카드 수 */
  reviewSkipped: number;
  /** 분리에 쓴 뜻 위치 (자동이면 감지한 쪽) */
  meaningSide: MeaningSide;
  /** 예문 쌍 수: 고르기 전 → 고른 뒤 */
  examplePairs: { before: number; after: number };
};

export function buildApkgRows(parsed: ApkgParsed, selection: ApkgSelection, langs: LangPair = { langFront: "en", langBack: "ko" }): ApkgRows {
  const meaningSide =
    selection.meaningPosition === "auto"
      ? selection.splitExamples
        ? detectMeaningSide(parsed, selection, langs).side
        : "end"
      : selection.meaningPosition;
  // 자동: 감지한 쪽 먼저, 안 되면 반대쪽 / 직접 고르면 그쪽만
  const sides: MeaningSide[] =
    selection.meaningPosition === "auto" ? (meaningSide === "start" ? ["start", "end"] : ["end", "start"]) : [meaningSide];
  const pick = canPickExamples(langs);
  const result: ApkgRows = {
    rows: [],
    deckIds: [],
    splitFlags: [],
    reviewFlags: [],
    clozeSkipped: 0,
    mediaRemoved: 0,
    reviewSkipped: 0,
    meaningSide,
    examplePairs: { before: 0, after: 0 },
  };

  for (const note of parsed.notes) {
    if (!selection.deckIds.has(note.deckId)) continue;
    if (note.cloze) {
      result.clozeSkipped += 1;
      continue;
    }
    const roles = selection.mappings[note.notetypeId] ?? [];
    const parts: Record<Exclude<FieldRole, "none">, string[]> = {
      front: [],
      back: [],
      example: [],
      exampleTranslation: [],
      note: [],
    };
    const headword = note.fields[roles.indexOf("front")] ?? "";
    let splitExample = "";
    let split = false;
    let review = false;
    note.fields.forEach((value, index) => {
      const role = roles[index] ?? "none";
      if (role === "back" && selection.splitExamples && note.html[index]) {
        const divided = splitMeaningAndExamples(note.html[index], { ...langs, headword, sides });
        if (divided.meaning) parts.back.push(divided.meaning);
        splitExample = divided.example;
        split = divided.split;
        review = divided.needsReview;
        return;
      }
      if (role !== "none" && value) parts[role].push(value);
    });
    if (review && selection.skipReview) {
      result.reviewSkipped += 1;
      continue;
    }
    result.mediaRemoved += note.media;
    if (selection.tagsToNote && note.tags.length > 0) parts.note.push(t("태그: {0}", { 0: note.tags.join(" ") }));
    // 나눈 예문은 매핑된 예문 필드(예문 뜻과 짝지은 것)보다 앞에 둔다
    const mapped = attachTranslations(parts.example.join("\n"), parts.exampleTranslation.join("\n"));
    let example = [splitExample, mapped].filter(Boolean).join("\n");
    if (pick && example) {
      result.examplePairs.before += examplePairs(example).length;
      example = pickExamples(example, headword, selection.maxExamples);
      result.examplePairs.after += examplePairs(example).length;
    }
    result.rows.push([parts.front.join("\n"), parts.back.join("\n"), example, parts.note.join("\n")]);
    result.deckIds.push(note.deckId);
    result.splitFlags.push(split);
    result.reviewFlags.push(review);
  }

  return result;
}

/** 선택된 덱 안에서 쓰이는 노트 타입만 (필드 매핑 화면용) */
export function usedNotetypeIds(parsed: ApkgParsed, deckIds: ReadonlySet<string>): Set<string> {
  const used = new Set<string>();
  for (const note of parsed.notes) if (deckIds.has(note.deckId)) used.add(note.notetypeId);
  return used;
}

export const APKG_GUIDE =
  t("Anki에서 파일 → 내보내기 → Anki 덱 패키지(.apkg)로 저장한 파일을 올리세요. 미디어를 빼고 내보내면 더 빨라요.");

/** 건너뛴 항목 안내 (클로즈 노트, 확인 필요 카드, 지운 이미지·소리) */
export function apkgNotes(clozeSkipped: number, mediaRemoved: number, reviewSkipped = 0): string[] {
  const notes: string[] = [];
  if (clozeSkipped > 0) notes.push(t("클로즈 노트 {0}개 건너뜀", { 0: formatNumber(clozeSkipped) }));
  if (reviewSkipped > 0) notes.push(t("확인 필요 {0}장 제외", { 0: formatNumber(reviewSkipped) }));
  if (mediaRemoved > 0) notes.push(t("이미지·소리 {0}개 제거", { 0: formatNumber(mediaRemoved) }));
  return notes;
}
