// 덱 화면에 끌어 놓은 파일을 '단어 추가·가져오기' 화면으로 넘기는 한 번용 자리. 받는 쪽이 꺼내면 바로 비운다.
import { IMPORT_FILE_EXTENSIONS } from "@/lib/constants";

let pending: { deckId: string; file: File } | null = null;

export function isImportableFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return IMPORT_FILE_EXTENSIONS.some((extension) => name.endsWith(extension));
}

export function setPendingImport(deckId: string, file: File) {
  pending = { deckId, file };
}

export function takePendingImport(deckId: string): File | null {
  if (pending?.deckId !== deckId) return null;
  const { file } = pending;
  pending = null;
  return file;
}
