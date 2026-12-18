import Papa from "papaparse";
import { t } from "@/lib/i18n";

export type Delimiter = "\t" | " - " | ",";

/** 감지 우선순위: 탭 → " - " → 쉼표 (뜻 안에 쉼표가 흔해서 쉼표를 마지막에 본다) */
export const DELIMITERS: readonly Delimiter[] = ["\t", " - ", ","];
export const DELIMITER_LABELS: Record<Delimiter, string> = {
  "\t": t("탭"),
  " - ": t("' - ' (하이픈)"),
  ",": t("쉼표"),
};

export type ColumnMapping = {
  front: number;
  back: number;
  example: number | null;
  note: number | null;
};

export type RowIssue = "empty_front" | "empty_back" | "too_long" | "duplicate_in_file" | "duplicate_existing";
export const ISSUE_LABELS: Record<RowIssue, string> = {
  empty_front: t("빈 단어"),
  empty_back: t("빈 뜻"),
  too_long: t("너무 긴 내용"),
  duplicate_in_file: t("중복 단어"),
  duplicate_existing: t("이미 있는 단어"),
};

export type PreviewRow = {
  /** 원본에서의 줄 번호(1부터) */
  line: number;
  front: string;
  back: string;
  example: string | null;
  note: string | null;
  issues: RowIssue[];
  /** update: 이미 있는 단어의 뜻·예문·메모를 갱신 */
  status: "ok" | "skip" | "error" | "update";
  /** update일 때 지금 덱에 있는 카드 (이전 값·카드 id) */
  previous?: ExistingCard;
};

export type ExistingCard = { id: string; back: string; example: string | null; note: string | null };

export type PreviewResult = {
  rows: PreviewRow[];
  valid: PreviewRow[];
  /** 갱신할 행 (updateExisting일 때만) */
  updates: PreviewRow[];
  errorCount: number;
  skippedCount: number;
};

const LIMITS = { front: 500, back: 2000, example: 2000, note: 2000 } as const;

const HEADER_ALIASES: Record<keyof ColumnMapping, readonly string[]> = {
  front: ["단어", "word", "front", "term", "영단어", "표제어", "単語"],
  back: ["뜻", "meaning", "back", "definition", "의미", "해석", "意味"],
  example: ["예문", "example", "sentence", "example sentence", "例文"],
  note: ["메모", "note", "notes", "memo", "비고", "メモ"],
};

function splitLines(text: string): string[] {
  return text.split(/\r\n|\n|\r/);
}

function stripBom(text: string): string {
  return text.replace(/^﻿/, "");
}

/** 단어 비교·저장용 정규화: 앞뒤 공백 제거, 연속 공백 하나로 */
export function normalizeFront(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

/** 붙여넣은 글의 구분자를 고른다. 절반 이상의 줄에 들어 있는 첫 후보를 쓴다. */
export function detectDelimiter(text: string): Delimiter {
  const lines = splitLines(stripBom(text))
    .filter((line) => line.trim() !== "")
    .slice(0, 200);
  if (lines.length === 0) return "\t";

  const threshold = Math.ceil(lines.length / 2);
  let best: Delimiter = "\t";
  let bestHits = 0;
  for (const delimiter of DELIMITERS) {
    const hits = lines.filter((line) => line.includes(delimiter)).length;
    if (hits >= threshold) return delimiter;
    if (hits > bestHits) {
      best = delimiter;
      bestHits = hits;
    }
  }
  return best;
}

/** 글을 행·열로 나눈다. 탭·쉼표는 따옴표 처리를 위해 Papa Parse를 쓴다. */
export function parseText(text: string, delimiter: Delimiter): string[][] {
  const clean = stripBom(text);
  if (delimiter === " - ") {
    return splitLines(clean)
      .filter((line) => line.trim() !== "")
      .map((line) => line.split(" - ").map((cell) => cell.trim()));
  }
  const result = Papa.parse<string[]>(clean, { delimiter, skipEmptyLines: "greedy" });
  return result.data.map((row) => row.map((cell) => (cell ?? "").trim()));
}

/**
 * AI 답에서 표만 남긴다: 코드 블록(```)이 있으면 그 안만, 제목 줄 앞의 설명 줄과
 * 이어서 받은 답에 다시 나온 제목 줄은 뺀다.
 */
export function cleanAiAnswer(text: string): string {
  const lines = splitLines(stripBom(text));
  const fenced: string[] = [];
  let inside = false;
  let hasFence = false;
  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      hasFence = true;
      inside = !inside;
      continue;
    }
    if (inside) fenced.push(line);
  }
  const body = (hasFence ? fenced : lines).filter((line) => line.trim() !== "");
  const isHeader = (line: string) => {
    const first = line.split(/[,\t]/)[0].trim().replace(/^"|"$/g, "").toLowerCase();
    return HEADER_ALIASES.front.includes(first);
  };
  const headerAt = body.findIndex(isHeader);
  const table = headerAt > 0 ? body.slice(headerAt) : body;
  return table.filter((line, index) => index === 0 || !isHeader(line)).join("\n");
}

/** 파일(CSV) 내용을 행·열로. 구분자는 Papa Parse가 자동으로 고른다. */
export function parseCsv(text: string): string[][] {
  const result = Papa.parse<string[]>(stripBom(text), { skipEmptyLines: "greedy" });
  return result.data.map((row) => row.map((cell) => (cell ?? "").trim()));
}

export function columnCount(rows: readonly (readonly string[])[]): number {
  return rows.reduce((max, row) => Math.max(max, row.length), 0);
}

/** 첫 줄이 제목 줄이면 그에 맞는 열 지정을 돌려준다 */
export function detectHeader(row: readonly string[] | undefined): ColumnMapping | null {
  if (!row) return null;
  const cells = row.map((cell) => cell.trim().toLowerCase());
  const find = (key: keyof ColumnMapping) => cells.findIndex((cell) => HEADER_ALIASES[key].includes(cell));
  const front = find("front");
  const back = find("back");
  if (front < 0 || back < 0) return null;
  const example = find("example");
  const note = find("note");
  return { front, back, example: example >= 0 ? example : null, note: note >= 0 ? note : null };
}

export function defaultMapping(columns: number): ColumnMapping {
  return {
    front: 0,
    back: 1,
    example: columns > 2 ? 2 : null,
    note: columns > 3 ? 3 : null,
  };
}

/**
 * 미리보기: 빈 단어·빈 뜻·너무 긴 내용·파일 안 중복은 오류(저장 안 함),
 * 덱에 이미 있는 단어는 건너뜀으로 표시한다. updateExisting이면 내용이 달라진 기존 단어는 갱신으로 표시한다.
 */
export function buildPreview(
  rows: readonly (readonly string[])[],
  mapping: ColumnMapping,
  options: {
    existingFronts?: ReadonlySet<string>;
    /** 정규화한 단어 → 덱에 있는 카드 (갱신 비교용) */
    existingCards?: ReadonlyMap<string, ExistingCard>;
    updateExisting?: boolean;
    firstLine?: number;
  } = {},
): PreviewResult {
  const existing = options.existingFronts ?? new Set<string>(options.existingCards?.keys() ?? []);
  const firstLine = options.firstLine ?? 1;
  const seen = new Set<string>();
  const seenExisting = new Set<string>();
  const result: PreviewRow[] = [];

  rows.forEach((row, index) => {
    const cell = (col: number | null) => (col === null ? "" : (row[col] ?? "").trim());
    const front = normalizeFront(cell(mapping.front));
    const back = cell(mapping.back);
    const example = cell(mapping.example) || null;
    const note = cell(mapping.note) || null;

    const issues: RowIssue[] = [];
    if (!front) issues.push("empty_front");
    if (!back) issues.push("empty_back");
    if (
      front.length > LIMITS.front ||
      back.length > LIMITS.back ||
      (example?.length ?? 0) > LIMITS.example ||
      (note?.length ?? 0) > LIMITS.note
    ) {
      issues.push("too_long");
    }
    if (front) {
      if (existing.has(front)) {
        // 같은 기존 단어가 파일에 또 나오면 두 번째부터는 오류 (한 카드를 두 번 갱신하지 않게)
        if (seenExisting.has(front)) issues.push("duplicate_in_file");
        else {
          issues.push("duplicate_existing");
          seenExisting.add(front);
        }
      } else if (seen.has(front)) issues.push("duplicate_in_file");
      else if (issues.length === 0) seen.add(front);
    }

    let status: PreviewRow["status"] =
      issues.length === 0 ? "ok" : issues.length === 1 && issues[0] === "duplicate_existing" ? "skip" : "error";
    let previous: ExistingCard | undefined;
    if (status === "skip" && options.updateExisting) {
      const current = options.existingCards?.get(front);
      if (current && (current.back !== back || current.example !== example || current.note !== note)) {
        status = "update";
        previous = current;
      }
    }
    result.push({ line: firstLine + index, front, back, example, note, issues, status, ...(previous && { previous }) });
  });

  return {
    rows: result,
    valid: result.filter((row) => row.status === "ok"),
    updates: result.filter((row) => row.status === "update"),
    errorCount: result.filter((row) => row.status === "error").length,
    skippedCount: result.filter((row) => row.status === "skip").length,
  };
}
