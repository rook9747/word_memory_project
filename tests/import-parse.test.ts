import { describe, expect, it } from "vitest";
import {
  buildPreview,
  columnCount,
  defaultMapping,
  detectDelimiter,
  detectHeader,
  normalizeFront,
  parseCsv,
  parseText,
} from "@/lib/import/parse";

describe("구분자 감지", () => {
  it("엑셀·구글 시트 복사(탭)를 알아본다", () => {
    expect(detectDelimiter("apple\t사과\nborrow\t빌리다")).toBe("\t");
  });

  it("뜻에 쉼표가 있어도 탭을 우선한다", () => {
    expect(detectDelimiter("apple\t사과, 능금\nborrow\t빌리다, 꾸다")).toBe("\t");
  });

  it('" - " 구분자를 알아본다', () => {
    expect(detectDelimiter("apple - 사과\nborrow - 빌리다\ncandid - 솔직한")).toBe(" - ");
  });

  it('" - "가 있으면 뜻 안의 쉼표보다 우선한다', () => {
    expect(detectDelimiter("apple - 사과, 능금\nborrow - 빌리다")).toBe(" - ");
  });

  it("쉼표 구분을 알아본다", () => {
    expect(detectDelimiter("apple,사과\nborrow,빌리다")).toBe(",");
  });

  it("빈 줄은 판단에서 뺀다", () => {
    expect(detectDelimiter("\n\napple,사과\n\nborrow,빌리다\n")).toBe(",");
  });

  it("well-known 같은 단어 속 하이픈은 구분자로 보지 않는다", () => {
    expect(detectDelimiter("well-known,잘 알려진\nself-made,자수성가한")).toBe(",");
  });
});

describe("행 나누기", () => {
  it("탭: 앞뒤 공백을 정리하고 빈 줄을 건너뛴다", () => {
    expect(parseText(" apple \t 사과 \n\nborrow\t빌리다\n", "\t")).toEqual([
      ["apple", "사과"],
      ["borrow", "빌리다"],
    ]);
  });

  it("쉼표: 따옴표 안의 쉼표는 한 칸으로 본다", () => {
    expect(parseText('apple,"사과, 능금"\nborrow,빌리다', ",")).toEqual([
      ["apple", "사과, 능금"],
      ["borrow", "빌리다"],
    ]);
  });

  it('" - ": 예문·메모 열까지 나눈다', () => {
    expect(parseText("apple - 사과 - I ate an apple. - 과일", " - ")).toEqual([
      ["apple", "사과", "I ate an apple.", "과일"],
    ]);
  });

  it("CSV 파일: BOM을 지우고 구분자를 자동으로 고른다", () => {
    expect(parseCsv("﻿단어,뜻\napple,사과")).toEqual([
      ["단어", "뜻"],
      ["apple", "사과"],
    ]);
  });

  it("열 수는 가장 긴 행 기준", () => {
    expect(columnCount([["a", "b"], ["a", "b", "c", "d"]])).toBe(4);
  });
});

describe("제목 줄·열 지정", () => {
  it("템플릿 제목 줄을 알아보고 열을 맞춘다", () => {
    expect(detectHeader(["단어", "뜻", "예문", "메모"])).toEqual({ front: 0, back: 1, example: 2, note: 3 });
  });

  it("순서가 다른 영어 제목 줄도 맞춘다", () => {
    expect(detectHeader(["Meaning", "Word"])).toEqual({ front: 1, back: 0, example: null, note: null });
  });

  it("일반 데이터 줄은 제목 줄로 보지 않는다", () => {
    expect(detectHeader(["apple", "사과"])).toBeNull();
  });

  it("기본 열 지정: 열 수만큼 예문·메모를 잡는다", () => {
    expect(defaultMapping(2)).toEqual({ front: 0, back: 1, example: null, note: null });
    expect(defaultMapping(4)).toEqual({ front: 0, back: 1, example: 2, note: 3 });
  });
});

describe("미리보기 오류 줄·중복", () => {
  const mapping = defaultMapping(2);

  it("빈 뜻·빈 단어는 오류 줄로 표시하고 저장 목록에서 뺀다", () => {
    const result = buildPreview(
      [
        ["apple", "사과"],
        ["borrow", ""],
        ["", "솔직한"],
      ],
      mapping,
    );
    expect(result.valid.map((row) => row.front)).toEqual(["apple"]);
    expect(result.errorCount).toBe(2);
    expect(result.rows[1].issues).toContain("empty_back");
    expect(result.rows[2].issues).toContain("empty_front");
  });

  it("파일 안에서 같은 단어가 또 나오면 두 번째부터 오류", () => {
    const result = buildPreview(
      [
        ["apple", "사과"],
        ["apple", "능금"],
      ],
      mapping,
    );
    expect(result.valid).toHaveLength(1);
    expect(result.rows[1].issues).toEqual(["duplicate_in_file"]);
    expect(result.rows[1].status).toBe("error");
  });

  it("공백만 다른 단어도 중복으로 본다", () => {
    const result = buildPreview(
      [
        ["take  off", "이륙하다"],
        [" take off ", "벗다"],
      ],
      mapping,
    );
    expect(result.rows[0].front).toBe("take off");
    expect(result.rows[1].issues).toEqual(["duplicate_in_file"]);
  });

  it("덱에 이미 있는 단어는 건너뜀으로 세고 저장하지 않는다", () => {
    const result = buildPreview(
      [
        ["apple", "사과"],
        ["borrow", "빌리다"],
      ],
      mapping,
      { existingFronts: new Set(["apple"]) },
    );
    expect(result.skippedCount).toBe(1);
    expect(result.errorCount).toBe(0);
    expect(result.valid.map((row) => row.front)).toEqual(["borrow"]);
    expect(result.rows[0].status).toBe("skip");
  });

  it("앞 줄이 오류(빈 뜻)면 뒤의 같은 단어는 정상으로 저장한다", () => {
    const result = buildPreview(
      [
        ["apple", ""],
        ["apple", "사과"],
      ],
      mapping,
    );
    expect(result.rows[0].status).toBe("error");
    expect(result.rows[1].status).toBe("ok");
  });

  it("줄 번호는 제목 줄을 고려해 원본과 맞춘다", () => {
    const result = buildPreview([["apple", "사과"]], mapping, { firstLine: 2 });
    expect(result.rows[0].line).toBe(2);
  });

  it("예문·메모 열은 선택이고, 비어 있으면 null", () => {
    const result = buildPreview([["apple", "사과", "", "과일"]], defaultMapping(4));
    expect(result.rows[0].example).toBeNull();
    expect(result.rows[0].note).toBe("과일");
  });

  it("단어↔뜻 바꾸기", () => {
    const result = buildPreview([["사과", "apple"]], { front: 1, back: 0, example: null, note: null });
    expect(result.rows[0].front).toBe("apple");
    expect(result.rows[0].back).toBe("사과");
  });

  it("1,000줄 붙여넣기를 한 번에 처리한다", () => {
    const text = Array.from({ length: 1000 }, (_, i) => `word${i}\t뜻${i}`).join("\n");
    const rows = parseText(text, detectDelimiter(text));
    const result = buildPreview(rows, defaultMapping(columnCount(rows)));
    expect(result.valid).toHaveLength(1000);
    expect(result.errorCount).toBe(0);
  });

  it("단어 정규화: 앞뒤 공백 제거, 연속 공백 하나로", () => {
    expect(normalizeFront("  give   up ")).toBe("give up");
  });
});
