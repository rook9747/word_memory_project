// Anki 덱 패키지(.apkg) 가져오기에서 Worker와 화면이 함께 쓰는 타입
import type { MeaningPosition } from "@/lib/constants";

export type ApkgErrorCode = "not_zip" | "no_collection" | "corrupt" | "unsupported" | "too_large";

export class ApkgError extends Error {
  code: ApkgErrorCode;
  constructor(code: ApkgErrorCode, detail?: string) {
    super(detail ? `${code}: ${detail}` : code);
    this.code = code;
  }
}

export type ApkgStage = "unzip" | "db" | "clean";
export type ApkgProgress = { stage: ApkgStage; ratio: number };

export type CollectionFile = "collection.anki21b" | "collection.anki21" | "collection.anki2";
/** legacy: col 테이블 JSON(구형), modern: notetypes·fields·decks 테이블(신형) */
export type ApkgSchema = "legacy" | "modern";

export type ApkgDeck = {
  id: string;
  /** 계층 이름 조각 (예: ["전체", "영어"]) */
  path: string[];
  /** 화면 표시용 (예: "전체 › 영어") */
  label: string;
  noteCount: number;
};

export type ApkgNotetype = {
  id: string;
  name: string;
  fields: string[];
  /** 필드별 예시: 비어 있지 않은 값 최대 3개, 그중 하나는 가장 긴 값 (필드 매핑 화면용) */
  samples: string[][];
  noteCount: number;
};

export type ApkgNote = {
  deckId: string;
  notetypeId: string;
  /** HTML을 정리한 필드 값 (필드 ord 순) */
  fields: string[];
  /** 정리 전 원본 HTML (뜻·예문 분리에 쓴다. 화면에 그대로 렌더링하지 않는다) */
  html: string[];
  /** 지운 이미지·소리 수 */
  media: number;
  tags: string[];
  cloze: boolean;
};

export type ApkgParsed = {
  schema: ApkgSchema;
  collectionFile: CollectionFile;
  decks: ApkgDeck[];
  notetypes: ApkgNotetype[];
  notes: ApkgNote[];
};

/** 필드를 보낼 곳: 단어·뜻·예문·예문 뜻·메모·사용 안 함 */
export type FieldRole = "front" | "back" | "example" | "exampleTranslation" | "note" | "none";

export type ApkgSelection = {
  deckIds: ReadonlySet<string>;
  /** 노트 타입 id → 필드 ord 순 역할 */
  mappings: Record<string, FieldRole[]>;
  tagsToNote: boolean;
  /** 뜻 필드 안에 섞인 예문을 예문 칸으로 나누기 */
  splitExamples: boolean;
  /** 뜻 필드에서 뜻이 놓인 곳 (자동이면 덱에서 감지) */
  meaningPosition: MeaningPosition;
  /** 카드당 남길 예문 수 (null = 전체) */
  maxExamples: number | null;
  /** 확인 필요(뜻을 못 찾은) 카드는 가져오지 않기 */
  skipReview: boolean;
};

export type WorkerRequest = { file: File };
export type WorkerResponse =
  | { type: "progress"; progress: ApkgProgress }
  | { type: "done"; result: ApkgParsed }
  | { type: "error"; code: ApkgErrorCode };
