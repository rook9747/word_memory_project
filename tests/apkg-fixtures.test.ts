// 실제 Anki에서 내보낸 .apkg 확인용. tests/fixtures/*.apkg 또는 APKG_FILE 환경 변수의 파일을 읽는다(없으면 건너뜀).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import initSqlJs from "sql.js";
import { describe, expect, it } from "vitest";
import { parseApkgBytes } from "@/lib/import/apkg/parse";
import { buildApkgRows, defaultSelection } from "@/lib/import/apkg/rows";

const fixtureDirs = [join(__dirname, "fixtures"), join(__dirname, "fixtures", "local")];
const files = [
  ...fixtureDirs.flatMap((dir) =>
    existsSync(dir) ? readdirSync(dir).filter((name) => name.endsWith(".apkg")).map((name) => join(dir, name)) : [],
  ),
  ...(process.env.APKG_FILE ? [process.env.APKG_FILE] : []),
];

describe.skipIf(files.length === 0)("실제 .apkg 파일", () => {
  it.each(files)("%s 를 읽는다", async (file) => {
    const SQL = await initSqlJs();
    const started = Date.now();
    const parsed = await parseApkgBytes(new Uint8Array(readFileSync(file)), async () => SQL);
    const selection = defaultSelection(parsed);
    const rows = buildApkgRows(parsed, selection);
    console.info(
      JSON.stringify(
        {
          file: basename(file),
          ms: Date.now() - started,
          collection: parsed.collectionFile,
          schema: parsed.schema,
          decks: parsed.decks.map((deck) => `${deck.label} (${deck.noteCount})`),
          notetypes: parsed.notetypes.map((type) => ({ name: type.name, fields: type.fields, samples: type.samples.map((values) => values.map((v) => v.slice(0, 40))) })),
          notes: parsed.notes.length,
          rows: rows.rows.length,
          clozeSkipped: rows.clozeSkipped,
          splitExamples: selection.splitExamples,
          splitCards: rows.splitFlags.filter(Boolean).length,
          needsReview: rows.reviewFlags.filter(Boolean).length,
          mediaRemoved: rows.mediaRemoved,
          firstRows: rows.rows.slice(0, 3),
        },
        null,
        2,
      ),
    );
    expect(parsed.notes.length).toBeGreaterThan(0);
    expect(parsed.decks.length).toBeGreaterThan(0);
  });
});
