// .apkg 파싱 전용 Web Worker: 큰 덱도 화면이 멈추지 않게 압축 해제·DB 읽기·정리를 여기서 한다.
import initSqlJs from "sql.js";
import { SQL_WASM_PATH } from "@/lib/constants";
import { parseApkgBytes } from "@/lib/import/apkg/parse";
import { ApkgError, type WorkerRequest, type WorkerResponse } from "@/lib/import/apkg/types";

type WorkerScope = {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage(message: WorkerResponse): void;
};

const scope = globalThis as unknown as WorkerScope;

scope.onmessage = async (event) => {
  try {
    const bytes = new Uint8Array(await event.data.file.arrayBuffer());
    const result = await parseApkgBytes(
      bytes,
      // wasm은 외부 CDN이 아니라 public/에서 불러온다
      () => initSqlJs({ locateFile: () => SQL_WASM_PATH }),
      (progress) => scope.postMessage({ type: "progress", progress }),
    );
    scope.postMessage({ type: "done", result });
  } catch (error) {
    scope.postMessage({ type: "error", code: error instanceof ApkgError ? error.code : "corrupt" });
  }
};
