// .apkg 바이트 → 정리된 노트. Worker와 테스트(Node)가 함께 쓴다. sql.js 초기화만 밖에서 받는다.
import { unzipSync } from "fflate";
import { decompress } from "fzstd";
import type { Database, SqlJsStatic } from "sql.js";
import { COLLECTION_PRIORITY, pickCollectionEntry, prepareCollection, readCollection } from "@/lib/import/apkg/collection";
import { ApkgError, type ApkgParsed, type ApkgProgress } from "@/lib/import/apkg/types";
import { t } from "@/lib/i18n";

const SQLITE_HEADER = "SQLite format 3\u0000";

function isSqlite(bytes: Uint8Array): boolean {
  if (bytes.length < SQLITE_HEADER.length) return false;
  for (let i = 0; i < SQLITE_HEADER.length; i += 1) {
    if (bytes[i] !== SQLITE_HEADER.charCodeAt(i)) return false;
  }
  return true;
}

/**
 * 신형 컬렉션은 이름 컬럼에 Anki 전용 `unicase` 콜레이션을 쓴다. sql.js에는 없어 해당 표를 읽을 수 없으므로
 * 스키마 글자만 내장 `nocase`로 바꿔 다시 연다. 읽기만 하고 이름을 비교·정렬하지 않으니 결과에는 영향이 없다.
 */
export function openCollection(SQL: SqlJsStatic, bytes: Uint8Array): Database {
  const db = new SQL.Database(bytes);
  const found = db.exec("select count(*) from sqlite_master where sql like '%unicase%'")[0]?.values[0]?.[0];
  if (!found) return db;
  db.run("pragma writable_schema = on");
  db.run(
    "update sqlite_master set sql = replace(replace(sql, 'unicase', 'nocase'), 'UNICASE', 'NOCASE') where sql like '%unicase%'",
  );
  db.run("pragma writable_schema = off");
  const patched = db.export();
  db.close();
  return new SQL.Database(patched);
}

export async function parseApkgBytes(
  zipBytes: Uint8Array,
  initSql: () => Promise<SqlJsStatic>,
  onProgress: (progress: ApkgProgress) => void = () => {},
): Promise<ApkgParsed> {
  onProgress({ stage: "unzip", ratio: 0 });
  let entries: Record<string, Uint8Array>;
  try {
    // 컬렉션 파일만 푼다. 미디어(숫자 이름 파일, media)는 건드리지 않는다.
    entries = unzipSync(zipBytes, { filter: (file) => COLLECTION_PRIORITY.includes(file.name as never) });
  } catch (error) {
    throw new ApkgError("not_zip", error instanceof Error ? error.message : undefined);
  }

  const collectionFile = pickCollectionEntry(Object.keys(entries));
  if (!collectionFile) throw new ApkgError("no_collection");

  let dbBytes = entries[collectionFile];
  if (collectionFile === "collection.anki21b") {
    try {
      dbBytes = decompress(dbBytes);
    } catch (error) {
      throw new ApkgError("corrupt", error instanceof Error ? error.message : "zstd");
    }
  }
  if (!isSqlite(dbBytes)) throw new ApkgError("corrupt", t("SQLite 파일이 아님"));
  onProgress({ stage: "unzip", ratio: 1 });

  onProgress({ stage: "db", ratio: 0 });
  const SQL = await initSql();
  let raw;
  let db: Database;
  try {
    db = openCollection(SQL, dbBytes);
  } catch (error) {
    throw new ApkgError("corrupt", error instanceof Error ? error.message : undefined);
  }
  try {
    raw = readCollection(db);
  } catch (error) {
    if (error instanceof ApkgError) throw error;
    throw new ApkgError("corrupt", error instanceof Error ? error.message : undefined);
  } finally {
    db.close();
  }
  onProgress({ stage: "db", ratio: 1 });

  return prepareCollection(raw, collectionFile, (ratio) => onProgress({ stage: "clean", ratio }));
}
