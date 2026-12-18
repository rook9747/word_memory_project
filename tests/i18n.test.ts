import { describe, expect, it } from "vitest";
import { localeFromLanguages } from "@/lib/i18n";

describe("localeFromLanguages", () => {
  it("브라우저 언어 목록에서 처음 나오는 지원 언어를 고른다", () => {
    expect(localeFromLanguages(["ja-JP", "en-US"])).toBe("ja");
    expect(localeFromLanguages(["ja"])).toBe("ja");
    expect(localeFromLanguages(["en-US", "ja-JP", "ko-KR"])).toBe("ja");
    expect(localeFromLanguages(["ko-KR", "ja"])).toBe("ko");
  });

  it("지원 언어가 없으면 한국어", () => {
    expect(localeFromLanguages(["en-US", "fr"])).toBe("ko");
    expect(localeFromLanguages([])).toBe("ko");
  });
});
