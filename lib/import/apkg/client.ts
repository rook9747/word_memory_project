// 화면에서 .apkg를 Worker로 읽는다
import { APKG_MAX_BYTES } from "@/lib/constants";
import {
  ApkgError,
  type ApkgErrorCode,
  type ApkgParsed,
  type ApkgProgress,
  type WorkerResponse,
} from "@/lib/import/apkg/types";
import { t } from "@/lib/i18n";

export const APKG_ERROR_MESSAGES: Record<ApkgErrorCode, string> = {
  not_zip: t("Anki 덱 파일(.apkg)이 아니에요. Anki에서 다시 내보내 주세요."),
  no_collection: t("파일 안에서 Anki 단어 데이터(컬렉션)를 찾지 못했어요."),
  corrupt: t("파일이 손상됐거나 읽을 수 없어요. Anki에서 다시 내보내 주세요."),
  unsupported: t("지원하지 않는 Anki 파일 형식이에요."),
  too_large: t("파일이 너무 커요(최대 {0}MB). 미디어를 빼고 다시 내보내 주세요.", { 0: APKG_MAX_BYTES / 1024 / 1024 }),
};

export function isApkgFile(file: File): boolean {
  return file.name.toLowerCase().endsWith(".apkg");
}

export function parseApkgFile(file: File, onProgress: (progress: ApkgProgress) => void): Promise<ApkgParsed> {
  if (file.size > APKG_MAX_BYTES) return Promise.reject(new ApkgError("too_large"));
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  return new Promise<ApkgParsed>((resolve, reject) => {
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const message = event.data;
      if (message.type === "progress") onProgress(message.progress);
      else if (message.type === "done") resolve(message.result);
      else reject(new ApkgError(message.code));
    };
    worker.onerror = () => reject(new ApkgError("corrupt", "worker"));
    worker.postMessage({ file });
  }).finally(() => worker.terminate());
}
