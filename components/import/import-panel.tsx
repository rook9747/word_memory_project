"use client";

import { cn } from "cn";
import { ClipboardPaste, FileSpreadsheet, PenLine, Sparkles, Upload } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { SimpleSelect } from "@/components/common/simple-select";
import { AiMaker } from "@/components/import/ai-maker";
import { ChapterSizeField, chapterResultMessage, parseChapterSize } from "@/components/deck/deck-form-dialog";
import { ApkgProgressView } from "@/components/import/apkg-progress";
import { ApkgSetup } from "@/components/import/apkg-setup";
import { ImportPreview } from "@/components/import/import-preview";
import { ManualCardForm } from "@/components/import/manual-card-form";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { CHAPTER_SIZE_DEFAULT, IMPORT_FILE_ACCEPT, IMPORT_MAX_ROWS, IMPORT_MAX_ROWS_APKG } from "@/lib/constants";
import { insertCards, setDeckChapters, toUserMessage, updateCards, updateDeck } from "@/lib/data";
import { formatNumber } from "@/lib/format";
import { APKG_ERROR_MESSAGES, isApkgFile, parseApkgFile } from "@/lib/import/apkg/client";
import { APKG_GUIDE, APKG_ROW_MAPPING, apkgNotes, buildApkgRows, defaultSelection } from "@/lib/import/apkg/rows";
import { ApkgError, type ApkgParsed, type ApkgProgress, type ApkgSelection } from "@/lib/import/apkg/types";
import { readImportFile, UnsupportedFileError } from "@/lib/import/files";
import { takePendingImport } from "@/lib/import/pending";
import {
  buildPreview,
  cleanAiAnswer,
  columnCount,
  defaultMapping,
  DELIMITER_LABELS,
  DELIMITERS,
  detectDelimiter,
  detectHeader,
  normalizeFront,
  parseText,
  type ColumnMapping,
  type Delimiter,
} from "@/lib/import/parse";
import type { CardRow, Deck } from "@/lib/types";
import { t } from "@/lib/i18n";

export type ImportTab = "ai" | "paste" | "file" | "manual";
export const IMPORT_TABS: readonly ImportTab[] = ["ai", "paste", "file", "manual"];
type LoadedFile = { name: string; rows: string[][]; source: "csv" | "xlsx" };
type LoadedApkg = { name: string; parsed: ApkgParsed };

const AUTO = "auto";

export function ImportPanel({
  deck,
  cards,
  initialTab,
  onImported,
}: {
  deck: Deck;
  cards: CardRow[];
  initialTab: ImportTab;
  onImported: () => Promise<void>;
}) {
  const [tab, setTab] = useState<ImportTab>(initialTab);
  const [pasteText, setPasteText] = useState("");
  const [aiText, setAiText] = useState("");
  const deferredText = useDeferredValue(pasteText);
  const deferredAiText = useDeferredValue(aiText);
  const aiTable = useMemo(() => cleanAiAnswer(deferredAiText), [deferredAiText]);
  const [delimiterChoice, setDelimiterChoice] = useState<typeof AUTO | Delimiter>(AUTO);
  const [file, setFile] = useState<LoadedFile | null>(null);
  const [apkg, setApkg] = useState<LoadedApkg | null>(null);
  const [apkgSelection, setApkgSelection] = useState<ApkgSelection | null>(null);
  const [apkgProgress, setApkgProgress] = useState<{ name: string; progress: ApkgProgress } | null>(null);
  const [fileBusy, setFileBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [headerOverride, setHeaderOverride] = useState<boolean | null>(null);
  const [mappingOverride, setMappingOverride] = useState<ColumnMapping | null>(null);
  const [saving, setSaving] = useState<{ done: number; total: number } | null>(null);
  const savedRef = useRef(0);
  // 휴대폰 파일 선택 창은 .apkg 같은 확장자를 몰라 파일을 못 고르게 막기도 해서, 터치 기기에서는 종류 제한 없이 열고 읽을 때 확인한다
  const [touchDevice] = useState(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const existingFronts = useMemo(() => new Set(cards.map((card) => normalizeFront(card.front))), [cards]);
  const existingCards = useMemo(
    () =>
      new Map(
        cards.map((card) => [
          normalizeFront(card.front),
          { id: card.id, back: card.back, example: card.example, note: card.note },
        ]),
      ),
    [cards],
  );
  const langs = useMemo(() => ({ langFront: deck.lang_front, langBack: deck.lang_back }), [deck.lang_front, deck.lang_back]);
  const [updateExisting, setUpdateExisting] = useState(false);
  // 챕터로 묶기: 바꾸기 전(null)에는 덱에 저장된 설정을 보여 준다
  const [chapterDraft, setChapterDraft] = useState<{ on: boolean; size: string } | null>(null);
  const chapterOn = chapterDraft?.on ?? deck.chapter_size !== null;
  const chapterSize = chapterDraft?.size ?? String(deck.chapter_size ?? CHAPTER_SIZE_DEFAULT);
  const nextChapterSize = chapterOn ? parseChapterSize(chapterSize) : null;
  const chapterInvalid = chapterOn && nextChapterSize === null;
  const nextPosition = useMemo(() => cards.reduce((max, card) => Math.max(max, card.position), -1) + 1, [cards]);

  const detected = useMemo(() => detectDelimiter(deferredText), [deferredText]);
  const aiDelimiter = useMemo(() => detectDelimiter(aiTable), [aiTable]);
  const delimiter = delimiterChoice === AUTO ? detected : delimiterChoice;

  const apkgRows = useMemo(
    () => (apkg && apkgSelection ? buildApkgRows(apkg.parsed, apkgSelection, langs) : null),
    [apkg, apkgSelection, langs],
  );
  const isApkg = tab === "file" && apkgRows !== null;

  const rawRows = useMemo(() => {
    if (tab === "paste") return deferredText.trim() ? parseText(deferredText, delimiter) : [];
    if (tab === "ai") return aiTable ? parseText(aiTable, aiDelimiter) : [];
    if (tab === "file") return apkgRows ? apkgRows.rows : (file?.rows ?? []);
    return [];
  }, [tab, deferredText, delimiter, aiTable, aiDelimiter, file, apkgRows]);

  const headerMapping = useMemo(() => (isApkg ? null : detectHeader(rawRows[0])), [rawRows, isApkg]);
  const hasHeader = isApkg ? false : (headerOverride ?? headerMapping !== null);
  const dataRows = useMemo(() => (hasHeader ? rawRows.slice(1) : rawRows), [rawRows, hasHeader]);
  const columns = isApkg ? 4 : columnCount(rawRows);
  const mapping = useMemo(
    () =>
      isApkg
        ? APKG_ROW_MAPPING
        : (mappingOverride ?? (hasHeader && headerMapping ? headerMapping : defaultMapping(columns))),
    [isApkg, mappingOverride, hasHeader, headerMapping, columns],
  );
  const preview = useMemo(
    () => buildPreview(dataRows, mapping, { existingCards, updateExisting, firstLine: hasHeader ? 2 : 1 }),
    [dataRows, mapping, existingCards, updateExisting, hasHeader],
  );
  const maxRows = isApkg ? IMPORT_MAX_ROWS_APKG : IMPORT_MAX_ROWS;
  const tooMany = dataRows.length > maxRows;

  // 덱 화면(카드 없음)에 끌어 놓은 파일이 있으면 이어서 읽는다
  const pendingCheckedRef = useRef(false);
  useEffect(() => {
    if (pendingCheckedRef.current) return;
    pendingCheckedRef.current = true;
    const dropped = takePendingImport(deck.id);
    // 덱 화면에서 끌어 놓으면 ?tab=file 로 열려 탭은 이미 '파일 올리기'
    if (dropped) void handleFile(dropped);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck.id]);

  function resetMapping() {
    setHeaderOverride(null);
    setMappingOverride(null);
  }

  async function handleApkg(selected: File) {
    setApkgProgress({ name: selected.name, progress: { stage: "unzip", ratio: 0 } });
    try {
      const parsed = await parseApkgFile(selected, (progress) => setApkgProgress({ name: selected.name, progress }));
      if (parsed.notes.length === 0) {
        toast.error(t("파일에 가져올 노트가 없어요."));
        return;
      }
      setApkg({ name: selected.name, parsed });
      setApkgSelection(defaultSelection(parsed, langs));
      setFile(null);
      resetMapping();
    } catch (error) {
      // 오류가 나도 지금까지의 입력은 그대로 둔다
      toast.error(error instanceof ApkgError ? APKG_ERROR_MESSAGES[error.code] : t("파일을 읽지 못했어요."));
    } finally {
      setApkgProgress(null);
    }
  }

  async function handleFile(selected: File | undefined) {
    if (!selected) return;
    if (isApkgFile(selected)) {
      await handleApkg(selected);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setFileBusy(true);
    try {
      const result = await readImportFile(selected);
      if (result.rows.length === 0) {
        toast.error(t("파일에서 내용을 찾지 못했어요."));
        return;
      }
      setFile({ name: selected.name, ...result });
      setApkg(null);
      setApkgSelection(null);
      resetMapping();
    } catch (error) {
      toast.error(error instanceof UnsupportedFileError ? error.message : t("파일을 읽지 못했어요."));
    } finally {
      setFileBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleSave() {
    const valid = preview.valid;
    const updates = preview.updates;
    const total = valid.length + updates.length;
    if (total === 0 || tooMany || chapterInvalid) return;
    savedRef.current = 0;
    setSaving({ done: 0, total });
    const report = (done: number) => {
      savedRef.current = done;
      setSaving({ done, total });
    };
    try {
      const result = await insertCards(
        deck.id,
        valid.map(({ front, back, example, note }) => ({ front, back, example, note })),
        nextPosition,
        report,
      );
      // 갱신: 카드 id를 그대로 두고 내용만 바꿔 복습 일정·기록을 유지한다
      const updated = await updateCards(
        deck.id,
        updates.map(({ previous, front, back, example, note }) => ({ id: previous!.id, front, back, example, note })),
        (done) => report(valid.length + done),
      );
      if (cards.length === 0 && deck.source === "manual") {
        const source = tab === "paste" || tab === "ai" ? "paste" : isApkg ? "apkg" : (file?.source ?? "csv");
        await updateDeck(deck.id, { source }).catch(() => undefined);
      }
      // 챕터 설정을 바꿨으면 새 단어까지 넣은 뒤 덱 전체를 다시 묶는다 (그대로면 DB가 새 단어만 이어서 묶음)
      let chapterNote: string | null = null;
      if (nextChapterSize !== deck.chapter_size) {
        try {
          chapterNote = chapterResultMessage(nextChapterSize, await setDeckChapters(deck.id, nextChapterSize));
        } catch (error) {
          toast.error(toUserMessage(error, t("챕터로 묶지 못했어요. 덱 정보에서 다시 묶어 주세요.")));
        }
      }
      const skipped = preview.skippedCount + result.skipped;
      toast.success(
        updateExisting
          ? t("추가 {0}장, 갱신 {1}장, 건너뜀 {2}장", { 0: formatNumber(result.inserted), 1: formatNumber(updated), 2: formatNumber(skipped) })
          : t("{0}장을 추가했어요.{1}", { 0: formatNumber(result.inserted), 1: skipped > 0 ? t(" 이미 있는 단어 {0}장은 건너뛰었어요.", { 0: formatNumber(skipped) }) : "" }),
      );
      if (chapterNote) toast.success(chapterNote);
      setPasteText("");
      setAiText("");
      setFile(null);
      setApkg(null);
      setApkgSelection(null);
      resetMapping();
      await onImported();
      setChapterDraft(null);
    } catch (error) {
      // 저장된 만큼은 '이미 있는 단어'로 건너뛰므로 다시 눌러도 안전하다
      toast.error(
        t("{0} / {1}장까지 저장했어요. {2}", { 0: formatNumber(savedRef.current), 1: formatNumber(total), 2: toUserMessage(error, t("다시 저장하면 나머지를 이어서 저장해요.")) }),
      );
      await onImported();
    } finally {
      setSaving(null);
    }
  }

  const delimiterOptions = [
    { value: AUTO, label: t("자동 (감지: {0})", { 0: DELIMITER_LABELS[detected] }) },
    ...DELIMITERS.map((value) => ({ value, label: DELIMITER_LABELS[value] })),
  ];

  const loadedName = apkg?.name ?? file?.name ?? null;
  const loadedCount = apkg ? t("노트 {0}개", { 0: formatNumber(apkg.parsed.notes.length) }) : file ? t("{0}줄", { 0: formatNumber(file.rows.length) }) : "";

  return (
    <div className="flex flex-col gap-5">
      <Tabs
        value={tab}
        onValueChange={(value) => {
          setTab(value as ImportTab);
          resetMapping();
        }}
      >
        {/* 휴대폰에서는 탭 4개를 2줄로 나눠 잘리지 않게 한다 */}
        <TabsList className="grid! h-auto! w-full grid-cols-2 gap-1 sm:flex! sm:h-10! sm:w-fit">
          <TabsTrigger value="ai" className="h-9 px-3">
            <Sparkles aria-hidden />
            {t("AI로 만들기")}
          </TabsTrigger>
          <TabsTrigger value="file" className="h-9 px-3">
            <FileSpreadsheet aria-hidden />
            {t("파일 올리기")}
          </TabsTrigger>
          <TabsTrigger value="paste" className="h-9 px-3">
            <ClipboardPaste aria-hidden />
            {t("붙여넣기")}
          </TabsTrigger>
          <TabsTrigger value="manual" className="h-9 px-3">
            <PenLine aria-hidden />{t("한 장씩 입력")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="ai" className="pt-2">
          <AiMaker deck={deck} text={aiText} onTextChange={setAiText} />
        </TabsContent>

        <TabsContent value="paste" className="flex flex-col gap-3 pt-2">
          <Textarea
            aria-label={t("붙여넣을 단어 목록")}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={t("apple\t사과\nborrow\t빌리다\n\n엑셀·구글 시트에서 단어·뜻 열을 복사해 붙여넣으세요.\n탭·쉼표·' - ' 구분자를 자동으로 알아봐요.")}
            className="min-h-48 rounded-xl bg-surface font-mono text-sm"
          />
          <div className="flex items-center gap-2">
            <Label htmlFor="delimiter" className="shrink-0">
              {t("구분자")}
            </Label>
            <SimpleSelect
              id="delimiter"
              value={delimiterChoice}
              options={delimiterOptions}
              onValueChange={(value) => {
                setDelimiterChoice(value as typeof AUTO | Delimiter);
                resetMapping();
              }}
              className="w-56"
            />
          </div>
        </TabsContent>

        <TabsContent value="file" className="flex flex-col gap-3 pt-2">
          <label
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              void handleFile(event.dataTransfer.files[0]);
            }}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed bg-surface px-6 py-10 text-center transition-colors",
              dragging ? "border-primary bg-primary-soft" : "border-border hover:border-primary",
            )}
          >
            <Upload className="size-6 text-primary" aria-hidden />
            <span className="text-sm font-bold text-ink">
              {fileBusy ? t("읽는 중…") : (loadedName ?? t("CSV·엑셀(.xlsx)·Anki(.apkg) 파일을 끌어 놓거나 눌러서 고르세요"))}
            </span>
            {loadedName && (
              <span className="text-xs text-ink-muted">{t("{0} · 다른 파일을 고르려면 다시 누르세요", { 0: loadedCount })}</span>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept={touchDevice ? undefined : IMPORT_FILE_ACCEPT}
              className="sr-only"
              disabled={apkgProgress !== null}
              onChange={(event) => void handleFile(event.target.files?.[0])}
            />
          </label>
          <p className="text-xs text-ink-muted">{APKG_GUIDE}</p>
          {apkgProgress && <ApkgProgressView fileName={apkgProgress.name} progress={apkgProgress.progress} />}
          {apkg && apkgSelection && !apkgProgress && (
            <ApkgSetup
              parsed={apkg.parsed}
              selection={apkgSelection}
              onChange={setApkgSelection}
              rows={apkgRows}
              langs={langs}
            />
          )}
        </TabsContent>

        <TabsContent value="manual" className="pt-2">
          <ManualCardForm
            deckId={deck.id}
            existingFronts={existingFronts}
            nextPosition={nextPosition}
            onAdded={onImported}
          />
        </TabsContent>
      </Tabs>

      {tab !== "manual" && rawRows.length > 0 && (
        <>
          <ImportPreview
            preview={preview}
            columns={columns}
            sampleRow={dataRows[0]}
            mapping={mapping}
            onMappingChange={setMappingOverride}
            hasHeader={hasHeader}
            onHasHeaderChange={(value) => {
              setHeaderOverride(value);
              setMappingOverride(null);
            }}
            fixedColumns={isApkg}
            notes={apkgRows ? apkgNotes(apkgRows.clozeSkipped, apkgRows.mediaRemoved, apkgRows.reviewSkipped) : []}
            rowTags={
              isApkg && apkgRows
                ? apkgRows.splitFlags.map((split, index) => ({ split, review: apkgRows.reviewFlags[index] }))
                : undefined
            }
            updateExisting={updateExisting}
            onUpdateExistingChange={setUpdateExisting}
          />
          {tooMany && (
            <p className="text-sm font-semibold text-destructive">
              {t("한 번에 최대 {0}줄까지 가져올 수 있어요. 나눠서 가져와 주세요.", { 0: formatNumber(maxRows) })}
            </p>
          )}
          <div className="rounded-2xl border border-border bg-surface p-4">
            <ChapterSizeField
              id="import-chapter"
              current={deck.chapter_size}
              on={chapterOn}
              size={chapterSize}
              onOnChange={(on) => setChapterDraft({ on, size: chapterSize })}
              onSizeChange={(size) => setChapterDraft({ on: chapterOn, size })}
            />
          </div>
          <div className="sticky bottom-0 -mx-4 flex items-center justify-end gap-3 border-t border-border bg-canvas/95 px-4 py-3 sm:mx-0 sm:rounded-2xl sm:border sm:bg-surface">
            <span className="mr-auto text-xs text-ink-muted">{t("오류 줄은 저장하지 않아요.")}</span>
            <Button
              size="lg"
              onClick={handleSave}
              disabled={
                saving !== null || preview.valid.length + preview.updates.length === 0 || tooMany || chapterInvalid
              }
            >
              {saving
                ? t("저장 중… {0} / {1}", { 0: formatNumber(saving.done), 1: formatNumber(saving.total) })
                : preview.updates.length > 0
                  ? t("{0}장 추가 · {1}장 갱신", { 0: formatNumber(preview.valid.length), 1: formatNumber(preview.updates.length) })
                  : t("{0}장 저장", { 0: formatNumber(preview.valid.length) })}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
