// 브라우저 전용: 파일 읽기와 템플릿 내려받기
import Papa from "papaparse";
import { TEMPLATE_FILE_NAME, TEMPLATE_HEADER, TEMPLATE_ROWS } from "@/lib/constants";
import { parseCsv } from "@/lib/import/parse";
import { t } from "@/lib/i18n";

export type ImportFileResult = { rows: string[][]; source: "csv" | "xlsx" };

/** 한국어 엑셀이 저장한 CSV는 EUC-KR인 경우가 많아, UTF-8이 아니면 EUC-KR로 다시 읽는다 */
async function readTextFile(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("euc-kr").decode(buffer);
  }
}

async function readSheetFile(file: File): Promise<string[][]> {
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) return [];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: false, defval: "", raw: false });
  return rows.map((row) => row.map((cell) => String(cell ?? "").trim()));
}

/** 지원하지 않는 파일: 메시지를 그대로 보여 준다 */
export class UnsupportedFileError extends Error {}

export async function readImportFile(file: File): Promise<ImportFileResult> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
    return { rows: await readSheetFile(file), source: "xlsx" };
  }
  if (name.endsWith(".csv") || name.endsWith(".tsv") || name.endsWith(".txt")) {
    return { rows: parseCsv(await readTextFile(file)), source: "csv" };
  }
  throw new UnsupportedFileError(t("CSV(.csv)·엑셀(.xlsx)·Anki(.apkg) 파일만 올릴 수 있어요."));
}

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function templateAoa(): string[][] {
  return [[...TEMPLATE_HEADER], ...TEMPLATE_ROWS.map((row) => [...row])];
}

export function downloadCsvTemplate() {
  // 엑셀에서 한글이 깨지지 않도록 BOM을 붙인다
  const csv = Papa.unparse(templateAoa());
  triggerDownload(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }), `${TEMPLATE_FILE_NAME}.csv`);
}

export async function downloadXlsxTemplate() {
  const XLSX = await import("xlsx");
  const sheet = XLSX.utils.aoa_to_sheet(templateAoa());
  sheet["!cols"] = [{ wch: 16 }, { wch: 16 }, { wch: 36 }, { wch: 12 }];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, t("단어"));
  XLSX.writeFile(workbook, `${TEMPLATE_FILE_NAME}.xlsx`);
}
