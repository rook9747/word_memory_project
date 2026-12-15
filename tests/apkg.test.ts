import { strToU8, zipSync } from "fflate";
import initSqlJs, { type SqlJsStatic } from "sql.js";
import { beforeAll, describe, expect, it } from "vitest";
import { cleanField, hasCloze } from "@/lib/import/apkg/clean";
import { deckLabel, deckPath, pickCollectionEntry, splitFields } from "@/lib/import/apkg/collection";
import { parseApkgBytes } from "@/lib/import/apkg/parse";
import { buildApkgRows, defaultSelection } from "@/lib/import/apkg/rows";
import { ApkgError, type ApkgSelection } from "@/lib/import/apkg/types";

let SQL: SqlJsStatic;
beforeAll(async () => {
  SQL = await initSqlJs();
});
const initSql = async () => SQL;

// ---------- 테스트용 .apkg 만들기 ----------
type NoteSpec = { id: number; mid: number; fields: string[]; tags?: string; cards: { did: number; ord: number }[] };

function addNotes(db: InstanceType<SqlJsStatic["Database"]>, notes: NoteSpec[]) {
  db.run("create table notes (id integer primary key, guid text, mid integer, mod integer, usn integer, tags text, flds text, sfld text, csum integer, flags integer, data text)");
  db.run("create table cards (id integer primary key, nid integer, did integer, ord integer)");
  let cardId = 1000;
  for (const note of notes) {
    db.run("insert into notes (id, mid, tags, flds) values (?, ?, ?, ?)", [note.id, note.mid, note.tags ?? "", note.fields.join("\x1f")]);
    for (const card of note.cards) db.run("insert into cards (id, nid, did, ord) values (?, ?, ?, ?)", [cardId++, note.id, card.did, card.ord]);
  }
}

/** 구형(schema 11): col 테이블의 models·decks JSON */
function legacyCollection(
  models: { id: number; name: string; fields: string[] }[],
  decks: { id: number; name: string }[],
  notes: NoteSpec[],
): Uint8Array {
  const db = new SQL.Database();
  db.run("create table col (id integer primary key, models text, decks text)");
  db.run("insert into col (id, models, decks) values (1, ?, ?)", [
    JSON.stringify(Object.fromEntries(models.map((m) => [m.id, { id: m.id, name: m.name, flds: m.fields.map((name, ord) => ({ name, ord })).reverse() }]))),
    JSON.stringify(Object.fromEntries(decks.map((d) => [d.id, d]))),
  ]);
  addNotes(db, notes);
  const bytes = db.export();
  db.close();
  return bytes;
}

/** 신형(schema 18): notetypes·fields·decks 테이블 + 실제 Anki처럼 unicase 콜레이션 */
function modernCollection(
  notetypes: { id: number; name: string; fields: string[] }[],
  decks: { id: number; name: string }[],
  notes: NoteSpec[],
): Uint8Array {
  const db = new SQL.Database();
  db.run("create table notetypes (id integer not null primary key, name text not null collate nocase, config blob)");
  db.run("create unique index idx_notetypes_name on notetypes (name)");
  db.run("create table fields (ntid integer not null, ord integer not null, name text not null collate nocase, config blob not null, primary key (ntid, ord)) without rowid");
  db.run("create unique index idx_fields_name_ntid on fields (name, ntid)");
  db.run("create table decks (id integer primary key not null, name text not null collate nocase, common blob)");
  db.run("create unique index idx_decks_name on decks (name)");
  db.run("create table col (id integer primary key, models text, decks text)");
  for (const type of notetypes) {
    db.run("insert into notetypes (id, name) values (?, ?)", [type.id, type.name]);
    type.fields.forEach((name, ord) => db.run("insert into fields (ntid, ord, name, config) values (?, ?, ?, x'')", [type.id, ord, name]));
  }
  for (const deck of decks) db.run("insert into decks (id, name) values (?, ?)", [deck.id, deck.name]);
  addNotes(db, notes);
  // sql.js는 unicase를 몰라 nocase로 만든 뒤 스키마 글자만 바꿔 실제 Anki 파일과 같게 한다
  db.run("pragma writable_schema = on");
  db.run("update sqlite_master set sql = replace(sql, 'collate nocase', 'COLLATE unicase')");
  db.run("pragma writable_schema = off");
  const bytes = db.export();
  db.close();
  return bytes;
}

/** zstd 프레임(압축 없는 raw 블록)으로 감싼다: anki21b 경로 시험용 */
function zstdRawFrame(content: Uint8Array): Uint8Array {
  const parts: number[] = [0x28, 0xb5, 0x2f, 0xfd, 0xa0];
  const size = content.length;
  parts.push(size & 0xff, (size >> 8) & 0xff, (size >> 16) & 0xff, (size >>> 24) & 0xff);
  const MAX = 128 * 1024;
  for (let offset = 0; offset < size; offset += MAX) {
    const chunk = content.subarray(offset, Math.min(offset + MAX, size));
    const last = offset + MAX >= size ? 1 : 0;
    const header = (chunk.length << 3) | last;
    parts.push(header & 0xff, (header >> 8) & 0xff, (header >> 16) & 0xff, ...chunk);
  }
  return Uint8Array.from(parts);
}

const dummyOldCollection = () =>
  legacyCollection([{ id: 1, name: "Basic", fields: ["Front", "Back"] }], [{ id: 1, name: "Default" }], [
    { id: 1, mid: 1, fields: ["Please update to the latest Anki version, then import the .colpkg/.apkg file again.", ""], cards: [{ did: 1, ord: 0 }] },
  ]);

const MODELS = [
  { id: 100, name: "기본", fields: ["앞면", "뒷면", "해석"] },
  { id: 200, name: "Cloze", fields: ["Text", "Back Extra"] },
];
const DECKS = [
  { id: 1, name: "Default" },
  { id: 10, name: "전체::영어" },
  { id: 11, name: "전체::영어::수능" },
];
const NOTES: NoteSpec[] = [
  { id: 1, mid: 100, fields: ["provide", "공급하다", "<div>We&nbsp;<b>provide</b> food.</div>"], tags: " 동사 수능 ", cards: [{ did: 11, ord: 0 }] },
  // 정방향·역방향 2장이 다른 덱에 있어도 노트 1개 → 1장, 덱은 첫 카드(ord 0) 기준
  { id: 2, mid: 100, fields: ["develop", "개발하다", ""], cards: [{ did: 10, ord: 1 }, { did: 11, ord: 0 }] },
  { id: 3, mid: 200, fields: ["{{c1::Seoul}} is the capital.", ""], cards: [{ did: 11, ord: 0 }] },
  { id: 4, mid: 100, fields: ["poise", '<img src="a.jpg">[sound:b.mp3]', "침착"], cards: [{ did: 10, ord: 0 }] },
];

// ---------- HTML 정리 ----------
describe("필드 HTML 정리", () => {
  it("<br>·<div>·</p>는 줄바꿈, 나머지 태그는 지운다", () => {
    expect(cleanField("one<br>two<div>three</div><p>four</p>five").text).toBe("one\ntwo\nthree\nfour\nfive");
    expect(cleanField('<span style="color:red"><b>bold</b> text</span>').text).toBe("bold text");
  });

  it("엔티티를 디코드하고 공백을 정리한다", () => {
    expect(cleanField("It&nbsp;takes&nbsp;&nbsp;great  poise &amp; skill").text).toBe("It takes great poise & skill");
    expect(cleanField("&lt;tag&gt; &quot;q&quot; &#39;a&#39; &#x2192; &hellip;").text).toBe('<tag> "q" \'a\' → …');
    expect(cleanField("  \n\n  앞뒤 공백  \n\n").text).toBe("앞뒤 공백");
  });

  it("이미지·소리는 지우고 개수를 센다", () => {
    const result = cleanField('뜻 <img src="x.png"> [sound:hello.mp3]<img src="y.jpg"/>');
    expect(result.text).toBe("뜻");
    expect(result.media).toBe(3);
  });

  it("미디어만 있던 필드는 빈 값", () => {
    expect(cleanField('<img src="only.jpg">').text).toBe("");
  });

  it("후리가나 같은 대괄호 표기는 그대로 둔다", () => {
    expect(cleanField("漢字[かんじ]を 読[よ]む").text).toBe("漢字[かんじ]を 読[よ]む");
  });

  it("script·style 내용과 주석은 지운다", () => {
    expect(cleanField("<style>.a{}</style>text<script>alert(1)</script><!-- c -->").text).toBe("text");
  });

  it("클로즈 감지", () => {
    expect(hasCloze("{{c1::Seoul}} is the capital")).toBe(true);
    expect(hasCloze("{{c12::a::hint}}")).toBe(true);
    expect(hasCloze("{{Front}}")).toBe(false);
  });
});

// ---------- 컬렉션 ----------
describe("컬렉션 파일·필드·덱 이름", () => {
  it("우선순위: anki21b > anki21 > anki2", () => {
    expect(pickCollectionEntry(["collection.anki2", "collection.anki21", "collection.anki21b", "media"])).toBe("collection.anki21b");
    expect(pickCollectionEntry(["collection.anki2", "collection.anki21"])).toBe("collection.anki21");
    expect(pickCollectionEntry(["collection.anki2", "0", "media"])).toBe("collection.anki2");
    expect(pickCollectionEntry(["media", "0"])).toBeNull();
  });

  it("\\x1f로 필드를 나눈다", () => {
    expect(splitFields("a\x1fb\x1f\x1fd")).toEqual(["a", "b", "", "d"]);
  });

  it("덱 계층은 :: 또는 \\x1f로 나누고 › 로 표시", () => {
    expect(deckLabel(deckPath("전체::영어::수능"))).toBe("전체 › 영어 › 수능");
    expect(deckLabel(deckPath("Parent\x1fChild"))).toBe("Parent › Child");
  });
});

describe("구형 .apkg (Support older Anki versions 켬)", () => {
  const zip = () =>
    zipSync({
      "collection.anki2": dummyOldCollection(),
      "collection.anki21": legacyCollection(MODELS, DECKS, NOTES),
      media: strToU8('{"0": "a.jpg"}'),
      "0": new Uint8Array([0xff, 0xd8, 0xff]),
    });

  it("안내용 anki2가 아니라 anki21을 읽고, 구형 스키마로 판단한다", async () => {
    const parsed = await parseApkgBytes(zip(), initSql);
    expect(parsed.collectionFile).toBe("collection.anki21");
    expect(parsed.schema).toBe("legacy");
  });

  it("노트 1개 → 1장, 덱은 첫 카드 기준", async () => {
    const parsed = await parseApkgBytes(zip(), initSql);
    expect(parsed.notes).toHaveLength(4);
    expect(parsed.notes.find((note) => note.fields[0] === "develop")?.deckId).toBe("11");
  });

  it("노트가 있는 덱만, 계층 이름으로 보여준다", async () => {
    const parsed = await parseApkgBytes(zip(), initSql);
    expect(parsed.decks.map((deck) => [deck.label, deck.noteCount])).toEqual([
      ["전체 › 영어", 1],
      ["전체 › 영어 › 수능", 3],
    ]);
  });

  it("노트 타입 필드는 ord 순, 필드별 예시는 비어 있지 않은 값 최대 3개(가장 긴 값 포함)", async () => {
    const parsed = await parseApkgBytes(zip(), initSql);
    const basic = parsed.notetypes.find((type) => type.name === "기본");
    expect(basic?.fields).toEqual(["앞면", "뒷면", "해석"]);
    expect(basic?.samples).toEqual([["provide", "develop", "poise"], ["공급하다", "개발하다"], ["We provide food.", "침착"]]);
  });

  it("진행률을 압축 해제 → DB → 정리 순서로 보낸다", async () => {
    const stages: string[] = [];
    await parseApkgBytes(zip(), initSql, (progress) => {
      if (stages.at(-1) !== progress.stage) stages.push(progress.stage);
    });
    expect(stages).toEqual(["unzip", "db", "clean"]);
  });
});

describe("최신 형식 .apkg (anki21b, zstd 압축)", () => {
  const zip = () =>
    zipSync({
      "collection.anki2": dummyOldCollection(),
      "collection.anki21b": zstdRawFrame(
        modernCollection(MODELS, DECKS.map((deck) => ({ ...deck, name: deck.name.replaceAll("::", "\x1f") })), NOTES),
      ),
      media: new Uint8Array([1, 2, 3]),
    });

  it("anki21b를 풀어 신형 스키마로 읽는다 (unicase 콜레이션 포함)", async () => {
    const parsed = await parseApkgBytes(zip(), initSql);
    expect(parsed.collectionFile).toBe("collection.anki21b");
    expect(parsed.schema).toBe("modern");
    expect(parsed.notes).toHaveLength(4);
    expect(parsed.notetypes.find((type) => type.id === "100")?.fields).toEqual(["앞면", "뒷면", "해석"]);
    expect(parsed.decks.map((deck) => deck.label)).toEqual(["전체 › 영어", "전체 › 영어 › 수능"]);
  });

  it("스키마는 파일 이름이 아니라 DB 내용으로 고른다", async () => {
    const parsed = await parseApkgBytes(zipSync({ "collection.anki21": modernCollection(MODELS, DECKS, NOTES) }), initSql);
    expect(parsed.schema).toBe("modern");
  });
});

describe("오류 구분", () => {
  const code = async (bytes: Uint8Array) => {
    try {
      await parseApkgBytes(bytes, initSql);
      return "ok";
    } catch (error) {
      return error instanceof ApkgError ? error.code : "other";
    }
  };

  it("zip이 아님", async () => {
    expect(await code(strToU8("hello, this is not a zip"))).toBe("not_zip");
  });

  it("컬렉션 파일 없음", async () => {
    expect(await code(zipSync({ media: strToU8("{}") }))).toBe("no_collection");
  });

  it("손상된 컬렉션", async () => {
    expect(await code(zipSync({ "collection.anki21": strToU8("broken") }))).toBe("corrupt");
    expect(await code(zipSync({ "collection.anki21b": strToU8("not zstd") }))).toBe("corrupt");
  });

  it("지원하지 않는 형식", async () => {
    const db = new SQL.Database();
    db.run("create table something (id integer)");
    const bytes = db.export();
    db.close();
    expect(await code(zipSync({ "collection.anki21": bytes }))).toBe("unsupported");
  });
});

// ---------- 행 만들기 ----------
describe("필드 매핑으로 가져올 행 만들기", () => {
  it("기본 매핑: 1번째 → 단어, 2번째 → 뜻. 클로즈는 건너뛰고 미디어 수를 센다", async () => {
    const parsed = await parseApkgBytes(zipSync({ "collection.anki21": legacyCollection(MODELS, DECKS, NOTES) }), initSql);
    const result = buildApkgRows(parsed, defaultSelection(parsed));
    expect(result.rows).toEqual([
      ["provide", "공급하다", "", ""],
      ["develop", "개발하다", "", ""],
      ["poise", "", "", ""],
    ]);
    expect(result.clozeSkipped).toBe(1);
    expect(result.mediaRemoved).toBe(2);
  });

  it("필드를 예문·메모로 보내고, 태그를 메모에 붙인다", async () => {
    const parsed = await parseApkgBytes(zipSync({ "collection.anki21": legacyCollection(MODELS, DECKS, NOTES) }), initSql);
    const selection: ApkgSelection = {
      ...defaultSelection(parsed),
      mappings: { "100": ["front", "back", "example"], "200": ["front", "none"] },
      tagsToNote: true,
    };
    const [first] = buildApkgRows(parsed, selection).rows;
    expect(first).toEqual(["provide", "공급하다", "We provide food.", "태그: 동사 수능"]);
  });

  it("같은 역할의 필드가 여럿이면 줄바꿈으로 합친다", async () => {
    const parsed = await parseApkgBytes(zipSync({ "collection.anki21": legacyCollection(MODELS, DECKS, NOTES) }), initSql);
    const selection: ApkgSelection = { ...defaultSelection(parsed), mappings: { "100": ["front", "back", "back"] } };
    expect(buildApkgRows(parsed, selection).rows[0][1]).toBe("공급하다\nWe provide food.");
  });

  it("고른 덱의 노트만", async () => {
    const parsed = await parseApkgBytes(zipSync({ "collection.anki21": legacyCollection(MODELS, DECKS, NOTES) }), initSql);
    const selection: ApkgSelection = { ...defaultSelection(parsed), deckIds: new Set(["10"]) };
    expect(buildApkgRows(parsed, selection).rows.map((row) => row[0])).toEqual(["poise"]);
  });
});

describe("큰 덱", () => {
  it("노트 1만 개: 파싱(Worker)과 화면 쪽 작업(행 만들기·미리보기)을 시간 안에 끝낸다", async () => {
    const { buildPreview } = await import("@/lib/import/parse");
    const { APKG_ROW_MAPPING } = await import("@/lib/import/apkg/rows");
    const notes: NoteSpec[] = Array.from({ length: 10_000 }, (_, i) => ({
      id: i + 1,
      mid: 100,
      fields: [`word${i}`, `<div>뜻&nbsp;${i}</div><br>`, `<b>example</b> ${i}`],
      cards: [{ did: 11, ord: 0 }],
    }));
    const zip = zipSync({ "collection.anki21": legacyCollection(MODELS, DECKS, notes) });

    const parseStart = performance.now();
    const parsed = await parseApkgBytes(zip, initSql);
    const parseMs = performance.now() - parseStart;

    const uiStart = performance.now();
    const rows = buildApkgRows(parsed, defaultSelection(parsed));
    const preview = buildPreview(rows.rows, APKG_ROW_MAPPING);
    const uiMs = performance.now() - uiStart;

    console.info(`1만 노트: 파싱 ${Math.round(parseMs)}ms, 화면 쪽 ${Math.round(uiMs)}ms`);
    expect(preview.valid).toHaveLength(10_000);
    expect(uiMs).toBeLessThan(1000);
  });
});
