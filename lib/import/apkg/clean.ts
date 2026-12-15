// Anki 필드 HTML → 일반 텍스트. Worker에서도 돌아야 해서 DOM 없이 순수 함수로 처리한다.

const SOUND = /\[sound:[^\]]*\]/gi;
const IMAGE = /<img\b[^>]*>/gi;
const CLOZE = /\{\{c\d+::/i;

const NAMED_ENTITIES: Record<string, string> = {
  nbsp: " ",
  ensp: " ",
  emsp: " ",
  thinsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  ndash: "–",
  mdash: "—",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  hellip: "…",
  middot: "·",
  bull: "•",
  laquo: "«",
  raquo: "»",
  times: "×",
  divide: "÷",
  deg: "°",
  plusmn: "±",
  copy: "©",
  reg: "®",
  trade: "™",
  larr: "←",
  rarr: "→",
  uarr: "↑",
  darr: "↓",
  harr: "↔",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (match, body: string) => {
    if (body[0] === "#") {
      const code = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[body.toLowerCase()] ?? match;
  });
}

/** 클로즈(빈칸) 표기 `{{c1::...}}`가 있는지 */
export function hasCloze(value: string): boolean {
  return CLOZE.test(value);
}

/**
 * 필드 HTML을 텍스트로: `<br>`·`<div>`·`</p>`는 줄바꿈, 나머지 태그는 지움,
 * 엔티티 디코드, 공백 정리. `[sound:…]`와 `<img>`는 지우고 개수를 센다.
 * `漢字[かんじ]` 같은 대괄호 표기는 그대로 둔다.
 */
export function cleanField(html: string): { text: string; media: number } {
  let media = 0;
  let text = html
    .replace(SOUND, () => {
      media += 1;
      return "";
    })
    .replace(IMAGE, () => {
      media += 1;
      return "";
    });

  text = text
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    // 블록 요소 경계는 줄바꿈 (빈 줄은 아래에서 합쳐진다)
    .replace(/<\/?(div|p|li|tr|h[1-6]|ul|ol|table|blockquote)\b[^>]*>/gi, "\n")
    .replace(/<\/?[a-z][^>]*>/gi, "");

  text = decodeEntities(text)
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[\s ]+/g, " ").trim())
    .filter((line) => line.length > 0)
    .join("\n");

  return { text, media };
}
