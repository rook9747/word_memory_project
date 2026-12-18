"use client";

import { cn } from "cn";
import { useState } from "react";
import { toast } from "sonner";
import { SimpleSelect, type SelectOption } from "@/components/common/simple-select";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useLibrary } from "@/contexts/LibraryContext";
import {
  CHAPTER_LABEL,
  CHAPTER_SIZE_DEFAULT,
  CHAPTER_SIZE_MAX,
  CHAPTER_SIZE_MIN,
  DEFAULT_LANG_BACK,
  DEFAULT_LANG_FRONT,
  LANGUAGES,
} from "@/lib/constants";
import { createDeck, setDeckChapters, toUserMessage, updateDeck } from "@/lib/data";
import { formatNumber } from "@/lib/format";
import type { Deck } from "@/lib/types";
import { t } from "@/lib/i18n";

/** 챕터 묶음 크기 입력값: 범위 안의 정수면 그 값, 아니면 null */
export function parseChapterSize(text: string): number | null {
  const value = Number(text);
  return text !== "" && Number.isInteger(value) && value >= CHAPTER_SIZE_MIN && value <= CHAPTER_SIZE_MAX
    ? value
    : null;
}

/** 저장 후 챕터 결과 안내 */
export function chapterResultMessage(size: number | null, chapters: number): string {
  if (size === null) return t("챕터 묶음을 풀었어요.");
  return chapters > 0 ? t("챕터 {0}개로 묶었어요.", { 0: formatNumber(chapters) }) : t("단어를 넣으면 {0}개씩 챕터로 묶어요.", { 0: size });
}

/** 챕터로 묶기: 켜기 + N개씩. current는 덱에 저장된 묶음 크기(null = 묶지 않음) */
export function ChapterSizeField({
  id,
  current,
  on,
  size,
  onOnChange,
  onSizeChange,
}: {
  id: string;
  current: number | null;
  on: boolean;
  size: string;
  onOnChange: (on: boolean) => void;
  onSizeChange: (size: string) => void;
}) {
  const parsed = parseChapterSize(size);
  const invalid = on && parsed === null;
  const hint = !on
    ? current !== null
      ? t("저장하면 챕터 묶음을 풀어요.")
      : t("켜면 카드 순서대로 {0} 1, 2…로 묶어 볼 수 있어요.", { 0: CHAPTER_LABEL })
    : invalid
      ? t("{0}~{1} 사이 숫자를 넣어 주세요.", { 0: CHAPTER_SIZE_MIN, 1: CHAPTER_SIZE_MAX })
      : parsed === current
        ? t("{0}개씩 묶여 있어요. 새 단어는 마지막 챕터부터 이어서 들어가요.", { 0: parsed })
        : t("저장하면 덱 전체를 카드 순서대로 {0}개씩 다시 묶어요.", { 0: parsed });

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-3">
          <Switch id={`${id}-on`} checked={on} onCheckedChange={onOnChange} />
          <Label htmlFor={`${id}-on`} className="font-bold">
            {t("챕터로 묶기")}
          </Label>
        </div>
        <div className="flex items-center gap-1.5">
          <Input
            id={`${id}-size`}
            inputMode="numeric"
            autoComplete="off"
            maxLength={3}
            value={size}
            disabled={!on}
            aria-invalid={invalid || undefined}
            aria-label={t("챕터 하나에 묶을 단어 수")}
            onChange={(event) => onSizeChange(event.target.value.replace(/\D/g, "").slice(0, 3))}
            className="h-8 w-16 text-center"
          />
          <span className="text-sm text-ink-muted">{t("개씩")}</span>
        </div>
      </div>
      <p className={cn("text-xs", invalid ? "text-destructive" : "text-ink-muted")}>{hint}</p>
    </div>
  );
}

const CUSTOM = "__custom";
const NO_FOLDER = "__none";
const LANG_OPTIONS: SelectOption[] = [
  ...LANGUAGES.map((lang) => ({ value: lang.code, label: `${lang.label} (${lang.code})` })),
  { value: CUSTOM, label: t("기타 (코드 직접 입력)") },
];

function isListed(code: string) {
  return LANGUAGES.some((lang) => lang.code === code);
}

/** 언어 선택: 목록에 없으면 언어 코드를 직접 입력 (예: it, pt) */
function LanguageField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  const [custom, setCustom] = useState(!isListed(value));
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <SimpleSelect
        id={id}
        value={custom ? CUSTOM : value}
        options={LANG_OPTIONS}
        onValueChange={(next) => {
          if (next === CUSTOM) {
            setCustom(true);
            onChange("");
          } else {
            setCustom(false);
            onChange(next);
          }
        }}
      />
      {custom && (
        <Input
          aria-label={t("{0} 코드", { 0: label })}
          value={value}
          maxLength={10}
          placeholder={t("예: it")}
          onChange={(e) => onChange(e.target.value.trim().toLowerCase())}
          className="h-10 rounded-xl"
        />
      )}
    </div>
  );
}

/** 덱 만들기(제목·언어) · 정보 수정(제목·언어·폴더). 만들 때 폴더는 지금 보고 있는 폴더(defaultFolderId)로 */
export function DeckFormDialog({
  open,
  onOpenChange,
  deck,
  defaultFolderId = null,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deck?: Deck | null;
  defaultFolderId?: string | null;
  onSaved?: (deck: Deck | null) => void;
}) {
  const { folders, reload } = useLibrary();
  const [title, setTitle] = useState("");
  const [langFront, setLangFront] = useState(DEFAULT_LANG_FRONT);
  const [langBack, setLangBack] = useState(DEFAULT_LANG_BACK);
  const [folderId, setFolderId] = useState<string>(NO_FOLDER);
  const [chapterOn, setChapterOn] = useState(false);
  const [chapterSize, setChapterSize] = useState(String(CHAPTER_SIZE_DEFAULT));
  const [busy, setBusy] = useState(false);
  const [formKey, setFormKey] = useState(0);

  // 열 때(또는 열린 채 덱이 바뀔 때) 칸을 덱 값으로 채운다 (effect 대신 렌더 중에 맞춘다)
  const [shown, setShown] = useState({ open: false, deck, defaultFolderId });
  if (shown.open !== open || shown.deck !== deck || shown.defaultFolderId !== defaultFolderId) {
    setShown({ open, deck, defaultFolderId });
    if (open) {
      setTitle(deck?.title ?? "");
      setLangFront(deck?.lang_front ?? DEFAULT_LANG_FRONT);
      setLangBack(deck?.lang_back ?? DEFAULT_LANG_BACK);
      setFolderId(deck?.folder_id ?? defaultFolderId ?? NO_FOLDER);
      setChapterOn((deck?.chapter_size ?? null) !== null);
      setChapterSize(String(deck?.chapter_size ?? CHAPTER_SIZE_DEFAULT));
      setFormKey((key) => key + 1);
    }
  }

  const nextChapterSize = chapterOn ? parseChapterSize(chapterSize) : null;
  const valid =
    title.trim().length > 0 &&
    langFront.length >= 2 &&
    langBack.length >= 2 &&
    (!chapterOn || nextChapterSize !== null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!valid) return;
    setBusy(true);
    const input = {
      title,
      lang_front: langFront,
      lang_back: langBack,
      folder_id: folderId === NO_FOLDER ? null : folderId,
    };
    try {
      if (deck) {
        await updateDeck(deck.id, input);
        let chapterNote = "";
        if (nextChapterSize !== deck.chapter_size) {
          const chapters = await setDeckChapters(deck.id, nextChapterSize);
          chapterNote = ` ${chapterResultMessage(nextChapterSize, chapters)}`;
        }
        await reload();
        toast.success(t("덱 정보를 저장했어요.{0}", { 0: chapterNote }));
        onSaved?.(null);
      } else {
        const created = await createDeck(input);
        await reload();
        toast.success(t("덱을 만들었어요. 단어를 넣어 보세요."));
        onSaved?.(created);
      }
      onOpenChange(false);
    } catch (error) {
      toast.error(toUserMessage(error, t("덱을 저장하지 못했어요.")));
    } finally {
      setBusy(false);
    }
  }

  const folderOptions: SelectOption[] = [
    { value: NO_FOLDER, label: t("폴더 없음") },
    ...folders.map((folder) => ({ value: folder.id, label: folder.name })),
  ];

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent>
        <form key={formKey} onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{deck ? t("덱 정보 수정") : t("새 덱 만들기")}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="deck-title">{t("덱 이름")}</Label>
            <Input
              id="deck-title"
              value={title}
              maxLength={100}
              required
              autoFocus
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("예: 토익 900 필수 어휘 Day 1–10")}
              className="h-10 rounded-xl"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <LanguageField id="deck-lang-front" label={t("단어 언어")} value={langFront} onChange={setLangFront} />
            <LanguageField id="deck-lang-back" label={t("뜻 언어")} value={langBack} onChange={setLangBack} />
          </div>
          {deck && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="deck-folder">{t("폴더")}</Label>
              <SimpleSelect id="deck-folder" value={folderId} options={folderOptions} onValueChange={setFolderId} />
            </div>
          )}
          {deck && (
            <ChapterSizeField
              id="deck-chapter"
              current={deck.chapter_size}
              on={chapterOn}
              size={chapterSize}
              onOnChange={setChapterOn}
              onSizeChange={setChapterSize}
            />
          )}
          <DialogFooter>
            <Button type="submit" disabled={busy || !valid}>
              {busy ? t("저장 중…") : deck ? t("저장") : t("만들기")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
