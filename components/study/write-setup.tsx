"use client";

import { Layers, Star, VolumeX } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { OptionButtons } from "@/components/common/option-buttons";
import { EmptyState } from "@/components/common/page-state";
import { type SelectOption, SimpleSelect } from "@/components/common/simple-select";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { WriteSettings } from "@/hooks/use-write-settings";
import {
  CHAPTER_LABEL,
  WRITE_CUSTOM_COUNT_MAX,
  WRITE_CUSTOM_COUNT_MIN,
  WRITE_ORDER_LABELS,
  WRITE_ORDERS,
  WRITE_QUESTION_COUNTS,
  WRITE_SCOPE_LABELS,
  WRITE_SCOPES,
  type WriteMode,
  type WriteOrder,
  type WriteScope,
} from "@/lib/constants";
import { formatNumber, languageLabel } from "@/lib/format";
import { type ChapterCount, resolveScope } from "@/lib/write-quiz";
import { t } from "@/lib/i18n";

/** 유형별 문제 안내 */
export const WRITE_PROMPTS: Record<WriteMode, string> = { write: t("뜻을 보고 단어 입력"), spell: t("발음을 듣고 철자 입력") };

/** 받아쓰기 가능 여부: 음성 목록 확인 중 · 가능 · 음성 읽기 미지원 · 덱 언어 음성 없음 */
export type SpellStatus = "checking" | "ready" | "unsupported" | "no_voice";

const ALL_COUNT = "all";
const CUSTOM_COUNT = "custom";
const PRESET_COUNTS: readonly (number | null)[] = WRITE_QUESTION_COUNTS;
const COUNT_OPTIONS = [
  ...PRESET_COUNTS.map((count) => ({
    value: count === null ? ALL_COUNT : String(count),
    label: count === null ? t("전체") : t("{0}문제", { 0: count }),
  })),
  { value: CUSTOM_COUNT, label: t("직접입력") },
];

/** 문제 수: 정해진 개수 · 전체 · 직접입력 (직접입력을 고르면 숫자 칸이 열린다). 쓰기 설정과 Test 시작 화면이 같이 쓴다 */
export function QuestionCountField({
  id,
  count,
  onChange,
}: {
  id: string;
  count: number | null;
  onChange: (count: number | null) => void;
}) {
  // 직접 쓴 숫자가 정해진 개수와 같아도 직접입력을 고른 상태를 유지한다
  const [customOpen, setCustomOpen] = useState(() => !PRESET_COUNTS.includes(count));
  const [focusInput, setFocusInput] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <OptionButtons
      label={t("문제 수")}
      options={COUNT_OPTIONS}
      value={customOpen ? CUSTOM_COUNT : count === null ? ALL_COUNT : String(count)}
      onChange={(value) => {
        setDraft(null);
        if (value === CUSTOM_COUNT) {
          setCustomOpen(true);
          setFocusInput(true);
          return;
        }
        setCustomOpen(false);
        onChange(value === ALL_COUNT ? null : Number(value));
      }}
    >
      {customOpen && (
        <div className="flex items-center gap-1.5">
          <Input
            id={id}
            autoFocus={focusInput}
            inputMode="numeric"
            autoComplete="off"
            maxLength={3}
            value={draft ?? (count === null ? "" : String(count))}
            placeholder={`${WRITE_CUSTOM_COUNT_MIN}~${WRITE_CUSTOM_COUNT_MAX}`}
            aria-label={t("풀 문제 수 ({0}~{1})", { 0: WRITE_CUSTOM_COUNT_MIN, 1: WRITE_CUSTOM_COUNT_MAX })}
            onChange={(event) => {
              const text = event.target.value.replace(/\D/g, "").slice(0, 3);
              setDraft(text);
              const value = Number(text);
              if (text && value >= WRITE_CUSTOM_COUNT_MIN && value <= WRITE_CUSTOM_COUNT_MAX) onChange(value);
            }}
            // 칸을 누르면 전체 선택: 바로 새 숫자를 쓸 수 있게
            onFocus={(event) => event.target.select()}
            onBlur={() => setDraft(null)}
            className="h-8 w-20 rounded-full px-3 text-center text-base font-bold md:text-xs"
          />
          <span className="text-xs font-bold text-ink-muted">{t("문제")}</span>
        </div>
      )}
    </OptionButtons>
  );
}

function SettingGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-bold text-ink">{label}</p>
      {children}
    </div>
  );
}

/** 범위: 전체 · 별표 · 챕터 (쓰기 설정과 Match 시작 화면이 같이 쓴다) */
export function ScopeField({
  idPrefix,
  scope,
  onScopeChange,
  chapters,
  chapter,
  onChapterChange,
}: {
  idPrefix: string;
  scope: WriteScope;
  onScopeChange: (scope: WriteScope) => void;
  /** 덱의 챕터 목록 (비어 있으면 '챕터' 범위를 숨긴다) */
  chapters: readonly ChapterCount[];
  /** 이 덱에서 마지막으로 고른 챕터 (없으면 첫 챕터) */
  chapter: number | null;
  onChapterChange: (chapter: number) => void;
}) {
  const resolved = resolveScope({ scope, chapter }, chapters);
  const scopes = WRITE_SCOPES.filter((item) => item !== "chapter" || chapters.length > 0);

  return (
    <OptionButtons
      label={t("범위")}
      options={scopes.map((item) => ({ value: item, label: WRITE_SCOPE_LABELS[item] }))}
      value={resolved.scope}
      onChange={(value) => onScopeChange(value as WriteScope)}
    >
      {resolved.scope === "chapter" && (
        <SimpleSelect
          id={`${idPrefix}-chapter`}
          aria-label={t("챕터 고르기")}
          value={String(resolved.chapter)}
          onValueChange={(value) => onChapterChange(Number(value))}
          options={chapters.map((item) => ({
            value: String(item.chapter),
            label: t("{0} {1} · {2}장", { 0: CHAPTER_LABEL, 1: item.chapter, 2: formatNumber(item.count) }),
          }))}
          className="h-8 w-auto min-w-40 rounded-full text-xs font-bold"
        />
      )}
    </OptionButtons>
  );
}

/** 범위 · 문제 수 · 순서 · 따라 쓰기 (시작 화면과 학습 중 설정 창이 같이 쓴다) */
export function WriteSettingsFields({
  settings,
  onChange,
  idPrefix,
  chapters,
  chapter,
  onChapterChange,
}: {
  settings: WriteSettings;
  onChange: (patch: Partial<WriteSettings>) => void;
  idPrefix: string;
  /** 덱의 챕터 목록 (비어 있으면 '챕터' 범위를 숨긴다) */
  chapters: readonly ChapterCount[];
  /** 이 덱에서 마지막으로 고른 챕터 (없으면 첫 챕터) */
  chapter: number | null;
  onChapterChange: (chapter: number) => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <SettingGroup label={t("범위")}>
        <ScopeField
          idPrefix={idPrefix}
          scope={settings.scope}
          onScopeChange={(scope) => onChange({ scope })}
          chapters={chapters}
          chapter={chapter}
          onChapterChange={onChapterChange}
        />
      </SettingGroup>
      <SettingGroup label={t("문제 수")}>
        <QuestionCountField id={`${idPrefix}-count`} count={settings.count} onChange={(count) => onChange({ count })} />
      </SettingGroup>
      <SettingGroup label={t("순서")}>
        <OptionButtons
          label={t("순서")}
          options={WRITE_ORDERS.map((order) => ({ value: order, label: WRITE_ORDER_LABELS[order] }))}
          value={settings.order}
          onChange={(value) => onChange({ order: value as WriteOrder })}
        />
      </SettingGroup>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-3">
          <Switch
            id={`${idPrefix}-follow`}
            checked={settings.followTyping}
            onCheckedChange={(checked) => onChange({ followTyping: checked })}
          />
          <Label htmlFor={`${idPrefix}-follow`} className="font-bold">
            {t("틀리면 따라 쓰기")}
          </Label>
        </div>
        <p className="text-xs text-ink-muted">{t("틀린 문제는 정답을 한 번 입력해야 다음 문제로 넘어가요.")}</p>
      </div>
    </div>
  );
}

/** 받아쓰기를 쓸 수 없을 때 안내 (받아쓰기 탭은 비활성) */
export function SpellUnavailableNotice({
  status,
  language,
  action,
}: {
  status: "unsupported" | "no_voice";
  language: string;
  action?: React.ReactNode;
}) {
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-coin/30 bg-coin-soft px-4 py-3.5 sm:px-5"
    >
      <div className="flex items-center gap-2.5">
        <VolumeX className="size-5 shrink-0 text-coin-ink" aria-hidden />
        <p className="text-xs font-bold text-coin-ink">
          {t("{0} 받아쓰기 대신 쓰기로 연습해 주세요.", { 0: status === "unsupported" ? t("이 브라우저는 음성 읽기를 지원하지 않아요.") : t("이 기기에 {0} 음성이 없어요.", { 0: language }) })}
        </p>
      </div>
      {action}
    </div>
  );
}

/** 시작 전: 덱 · 설정 · 빈 상태 · 시작 버튼 */
export function WriteSetup({
  mode,
  deckId,
  deckOptions,
  onDeckChange,
  langFront,
  cardCount,
  starredCount,
  chapters,
  chapter,
  onChapterChange,
  settings,
  onSettingsChange,
  spellStatus,
  onStart,
  onUseWrite,
}: {
  mode: WriteMode;
  deckId: string;
  deckOptions: SelectOption[];
  onDeckChange: (deckId: string) => void;
  langFront: string;
  cardCount: number;
  starredCount: number;
  chapters: readonly ChapterCount[];
  /** 이 덱에서 마지막으로 고른 챕터 */
  chapter: number | null;
  onChapterChange: (chapter: number) => void;
  settings: WriteSettings;
  onSettingsChange: (patch: Partial<WriteSettings>) => void;
  spellStatus: SpellStatus;
  onStart: () => void;
  onUseWrite: () => void;
}) {
  const resolved = resolveScope({ scope: settings.scope, chapter }, chapters);
  const pool =
    resolved.scope === "starred"
      ? starredCount
      : resolved.scope === "chapter"
        ? (chapters.find((item) => item.chapter === resolved.chapter)?.count ?? 0)
        : cardCount;
  const questionCount = settings.count === null ? pool : Math.min(settings.count, pool);
  const language = languageLabel(langFront);
  const spellBlocked = spellStatus === "unsupported" || spellStatus === "no_voice";

  let empty: React.ReactNode = null;
  if (cardCount === 0) {
    empty = (
      <EmptyState
        icon={Layers}
        title={t("카드가 없어요")}
        description={t("단어를 먼저 넣어 주세요.")}
        action={
          <Link href={`/decks/${deckId}/edit`} className={buttonVariants()}>
            {t("단어 넣기")}
          </Link>
        }
      />
    );
  } else if (pool === 0) {
    empty = (
      <EmptyState
        icon={Star}
        title={t("별표한 카드가 없어요")}
        description={t("학습 중에 별표를 누르거나 범위를 '전체'로 바꿔 주세요.")}
        action={
          <Button variant="secondary" onClick={() => onSettingsChange({ scope: "all" })}>
            {t("전체로 바꾸기")}
          </Button>
        }
      />
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-6 sm:gap-6 sm:px-6 sm:py-10">
      <section className="flex flex-col gap-6 rounded-2xl border border-border bg-surface p-5 sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-bold text-primary">{WRITE_PROMPTS[mode]}</span>
          <span className="text-xs font-medium text-ink-subtle">{language}</span>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="write-deck" className="text-xs font-bold">
            {t("덱")}
          </Label>
          <SimpleSelect id="write-deck" value={deckId} onValueChange={onDeckChange} options={deckOptions} />
          <p className="text-xs text-ink-muted">
            {t("카드 {0}장 · 별표 {1}장", { 0: formatNumber(cardCount), 1: formatNumber(starredCount) })}
          </p>
        </div>
        <WriteSettingsFields
          settings={settings}
          onChange={onSettingsChange}
          idPrefix="write-setup"
          chapters={chapters}
          chapter={chapter}
          onChapterChange={onChapterChange}
        />
      </section>

      {spellBlocked && (
        <SpellUnavailableNotice
          status={spellStatus === "unsupported" ? "unsupported" : "no_voice"}
          language={language}
          action={
            mode === "spell" && (
              <Button size="sm" variant="outline" onClick={onUseWrite}>
                {t("쓰기로 하기")}
              </Button>
            )
          }
        />
      )}

      {empty ?? (
        <Button
          size="lg"
          className="h-12 w-full rounded-xl text-sm font-extrabold"
          onClick={onStart}
          disabled={mode === "spell" && spellStatus !== "ready"}
        >
          {mode === "spell" && spellStatus === "checking" ? t("음성 확인 중…") : t("{0}문제 시작", { 0: formatNumber(questionCount) })}
        </Button>
      )}
    </div>
  );
}
