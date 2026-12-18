// .apkg 안의 Anki 컬렉션(SQLite) 읽기. sql.js Database를 받아 순수하게 처리한다.
import { cleanField, hasCloze } from "@/lib/import/apkg/clean";
import {
  ApkgError,
  type ApkgDeck,
  type ApkgNote,
  type ApkgNotetype,
  type ApkgParsed,
  type ApkgSchema,
  type CollectionFile,
} from "@/lib/import/apkg/types";
import { t } from "@/lib/i18n";

/** 최신 형식 패키지에는 "Anki를 업데이트하라"는 안내만 든 구버전 anki2가 함께 들어 있어 이 순서를 지킨다 */
export const COLLECTION_PRIORITY: readonly CollectionFile[] = [
  "collection.anki21b",
  "collection.anki21",
  "collection.anki2",
];

export function pickCollectionEntry(names: readonly string[]): CollectionFile | null {
  return COLLECTION_PRIORITY.find((name) => names.includes(name)) ?? null;
}

export const FIELD_SEPARATOR = "\x1f";

export function splitFields(flds: string): string[] {
  return flds.split(FIELD_SEPARATOR);
}

/** 덱 이름 계층: 구형은 `::`, 신형 DB는 `\x1f`로 나뉜다 */
export function deckPath(name: string): string[] {
  return name
    .split(/::|\x1f/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

export function deckLabel(path: readonly string[]): string {
  return path.join(" › ");
}

/** sql.js Database 중 쓰는 부분 */
export type SqlDb = {
  exec(sql: string): { columns: string[]; values: unknown[][] }[];
};

function rows(db: SqlDb, sql: string): unknown[][] {
  return db.exec(sql)[0]?.values ?? [];
}

type RawNotetype = { id: string; name: string; fields: string[] };
type RawDeck = { id: string; name: string };
type RawNote = { mid: string; flds: string; tags: string; did: string | null };

export type RawCollection = {
  schema: ApkgSchema;
  notetypes: RawNotetype[];
  decks: RawDeck[];
  notes: RawNote[];
};

function readLegacy(db: SqlDb): { notetypes: RawNotetype[]; decks: RawDeck[] } {
  const [row] = rows(db, "select models, decks from col limit 1");
  if (!row) throw new ApkgError("unsupported", t("col 테이블이 비어 있음"));
  const models = JSON.parse(String(row[0] ?? "{}")) as Record<
    string,
    { id: number | string; name: string; flds?: { name: string; ord: number }[] }
  >;
  const decks = JSON.parse(String(row[1] ?? "{}")) as Record<string, { id: number | string; name: string }>;
  return {
    notetypes: Object.entries(models).map(([key, model]) => ({
      id: String(model.id ?? key),
      name: String(model.name ?? ""),
      fields: [...(model.flds ?? [])].sort((a, b) => a.ord - b.ord).map((field) => String(field.name)),
    })),
    decks: Object.entries(decks).map(([key, deck]) => ({ id: String(deck.id ?? key), name: String(deck.name ?? "") })),
  };
}

function readModern(db: SqlDb): { notetypes: RawNotetype[]; decks: RawDeck[] } {
  // 이름 컬럼은 unicase 콜레이션이 걸려 있어 SQL에서 정렬·비교하지 않고 JS에서 다룬다
  const fieldsByType = new Map<string, { ord: number; name: string }[]>();
  for (const [ntid, ord, name] of rows(db, "select ntid, ord, name from fields")) {
    const key = String(ntid);
    const list = fieldsByType.get(key) ?? [];
    list.push({ ord: Number(ord), name: String(name) });
    fieldsByType.set(key, list);
  }
  return {
    notetypes: rows(db, "select id, name from notetypes").map(([id, name]) => ({
      id: String(id),
      name: String(name),
      fields: (fieldsByType.get(String(id)) ?? []).sort((a, b) => a.ord - b.ord).map((field) => field.name),
    })),
    decks: rows(db, "select id, name from decks").map(([id, name]) => ({ id: String(id), name: String(name) })),
  };
}

/** 스키마는 파일 이름이 아니라 DB 내용으로 고른다: fields 테이블이 있으면 신형 */
export function readCollection(db: SqlDb): RawCollection {
  const tables = new Set(rows(db, "select name from sqlite_master where type = 'table'").map(([name]) => String(name)));
  if (!tables.has("notes") || !tables.has("cards")) throw new ApkgError("unsupported", t("notes·cards 테이블 없음"));

  let schema: ApkgSchema;
  let meta: { notetypes: RawNotetype[]; decks: RawDeck[] };
  if (tables.has("fields") && tables.has("notetypes") && tables.has("decks")) {
    schema = "modern";
    meta = readModern(db);
  } else if (tables.has("col")) {
    schema = "legacy";
    meta = readLegacy(db);
  } else {
    throw new ApkgError("unsupported", t("노트 타입 정보를 찾지 못함"));
  }

  // 노트의 덱 = 그 노트 첫 카드(ord 순)의 덱
  const firstDeck = new Map<string, string>();
  for (const [nid, did] of rows(db, "select nid, did from cards order by nid, ord, id")) {
    const key = String(nid);
    if (!firstDeck.has(key)) firstDeck.set(key, String(did));
  }

  const notes = rows(db, "select id, mid, flds, tags from notes order by id").map(([id, mid, flds, tags]) => ({
    mid: String(mid),
    flds: String(flds ?? ""),
    tags: String(tags ?? ""),
    did: firstDeck.get(String(id)) ?? null,
  }));

  return { schema, ...meta, notes };
}

/**
 * 화면에서 쓸 형태로 정리: 노트 1개 → 1장, HTML 정리, 클로즈 표시, 덱·노트 타입별 개수.
 * 카드가 없는 노트는 덱을 알 수 없어 뺀다.
 */
export function prepareCollection(
  raw: RawCollection,
  collectionFile: CollectionFile,
  onProgress?: (ratio: number) => void,
): ApkgParsed {
  const notetypeById = new Map(raw.notetypes.map((type) => [type.id, type]));
  const notes: ApkgNote[] = [];
  const deckCounts = new Map<string, number>();
  const typeCounts = new Map<string, number>();
  // 노트 타입 → 필드별 { 앞쪽 값 최대 3개, 가장 긴 값 }
  const samples = new Map<string, { first: string[]; longest: string }[]>();
  const step = Math.max(1, Math.floor(raw.notes.length / 20));

  function collectSamples(typeId: string, fields: string[]) {
    const perField = samples.get(typeId) ?? [];
    fields.forEach((value, i) => {
      const slot = (perField[i] ??= { first: [], longest: "" });
      if (!value) return;
      if (slot.first.length < 3 && !slot.first.includes(value)) slot.first.push(value);
      if (value.length > slot.longest.length) slot.longest = value;
    });
    samples.set(typeId, perField);
  }

  raw.notes.forEach((note, index) => {
    if (index % step === 0) onProgress?.(index / raw.notes.length);
    if (note.did === null) return;
    const rawFields = splitFields(note.flds);
    let media = 0;
    const fields = rawFields.map((value) => {
      const cleaned = cleanField(value);
      media += cleaned.media;
      return cleaned.text;
    });
    if (!notetypeById.has(note.mid)) {
      // 노트 타입 정보가 빠진 노트: 필드 번호로 이름을 붙인다
      notetypeById.set(note.mid, {
        id: note.mid,
        name: t("알 수 없는 노트 타입"),
        fields: rawFields.map((_, i) => t("필드 {0}", { 0: i + 1 })),
      });
    }
    collectSamples(note.mid, fields);
    deckCounts.set(note.did, (deckCounts.get(note.did) ?? 0) + 1);
    typeCounts.set(note.mid, (typeCounts.get(note.mid) ?? 0) + 1);
    notes.push({
      deckId: note.did,
      notetypeId: note.mid,
      fields,
      html: rawFields,
      media,
      tags: note.tags.split(/\s+/).filter(Boolean),
      cloze: rawFields.some(hasCloze),
    });
  });
  onProgress?.(1);

  const decks: ApkgDeck[] = raw.decks
    .map((deck) => {
      const path = deckPath(deck.name);
      return { id: deck.id, path, label: deckLabel(path), noteCount: deckCounts.get(deck.id) ?? 0 };
    })
    .filter((deck) => deck.noteCount > 0)
    .sort((a, b) => a.label.localeCompare(b.label));

  // 덱 정보에 없는 덱 id를 가진 노트 (손상된 패키지 등)
  for (const [deckId, count] of deckCounts) {
    if (!decks.some((deck) => deck.id === deckId)) {
      decks.push({ id: deckId, path: [t("이름 없는 덱")], label: t("이름 없는 덱"), noteCount: count });
    }
  }

  const notetypes: ApkgNotetype[] = [...notetypeById.values()]
    .filter((type) => (typeCounts.get(type.id) ?? 0) > 0)
    .map((type) => ({
      id: type.id,
      name: type.name,
      fields: type.fields,
      // 비어 있지 않은 값 최대 3개, 그중 하나는 가장 긴 값 (첫 노트만 보면 섞인 예문을 놓친다)
      samples: type.fields.map((_, i) => {
        const slot = samples.get(type.id)?.[i];
        if (!slot) return [];
        const picks = slot.first.slice(0, 3);
        if (slot.longest && !picks.includes(slot.longest)) picks.splice(Math.min(picks.length, 2), 1, slot.longest);
        return picks;
      }),
      noteCount: typeCounts.get(type.id) ?? 0,
    }));

  return { schema: raw.schema, collectionFile, decks, notetypes, notes };
}
