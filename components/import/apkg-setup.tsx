"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { OptionButtons } from "@/components/common/option-buttons";
import { SimpleSelect, type SelectOption } from "@/components/common/simple-select";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { APKG_EXAMPLE_LIMITS, MEANING_POSITION_LABELS, MEANING_POSITIONS, type MeaningPosition } from "@/lib/constants";
import { examplePairs } from "@/lib/examples";
import { formatNumber } from "@/lib/format";
import {
  type ApkgRows,
  canPickExamples,
  FIELD_ROLE_LABELS,
  type LangPair,
  setFieldRole,
  usedNotetypeIds,
} from "@/lib/import/apkg/rows";
import type { ApkgParsed, ApkgSelection, FieldRole } from "@/lib/import/apkg/types";
import { t } from "@/lib/i18n";

const ROLE_OPTIONS: SelectOption[] = (Object.keys(FIELD_ROLE_LABELS) as FieldRole[]).map((role) => ({
  value: role,
  label: FIELD_ROLE_LABELS[role],
}));

/** 지금 설정으로 나뉜 결과를 카드 한 장씩 넘겨 보며 확인 (예문이 섞였던 카드만) */
function SampleCards({ rows }: { rows: ApkgRows }) {
  const candidates = useMemo(
    () => rows.rows.flatMap((_, i) => (rows.splitFlags[i] || rows.reviewFlags[i] ? [i] : [])),
    [rows],
  );
  const [at, setAt] = useState(0);
  if (candidates.length === 0) return null;
  const position = Math.min(at, candidates.length - 1);
  const index = candidates[position];
  const [front, back, example] = rows.rows[index];
  const pairs = examplePairs(example);

  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-border bg-canvas p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-ink">
          {t("예시 카드 확인")}
          <span className="font-semibold text-ink-muted tabular-nums">
            {formatNumber(position + 1)} / {formatNumber(candidates.length)}
          </span>
        </p>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" aria-label={t("이전 예시")} disabled={position === 0} onClick={() => setAt(position - 1)}>
            <ChevronLeft />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("다음 예시")}
            disabled={position === candidates.length - 1}
            onClick={() => setAt(position + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
      <p className="text-lg font-extrabold break-words text-ink">{front}</p>
      {rows.reviewFlags[index] && (
        <p className="text-xs font-bold text-coin-ink">{t("확인 필요: 뜻을 찾지 못해 원래 내용을 그대로 뜻에 둬요")}</p>
      )}
      <div className="w-fit max-w-full rounded-lg border border-primary/15 bg-primary-soft px-3 py-1.5">
        <p className="text-sm font-bold break-words whitespace-pre-line text-primary">{back}</p>
      </div>
      {pairs.length > 0 && (
        <ul className="flex flex-col gap-1.5 text-xs">
          {pairs.map((pair, i) => (
            <li key={i} className="flex flex-col gap-0.5">
              <span className="font-semibold break-words text-ink">{pair.sentence}</span>
              {pair.translation && <span className="break-words text-ink-muted">{pair.translation}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** .apkg 가져오기 2·3단계: 덱 선택, 노트 타입별 필드 매핑, 예문 분리·고르기, 태그 옵션 */
export function ApkgSetup({
  parsed,
  selection,
  onChange,
  rows,
  langs,
}: {
  parsed: ApkgParsed;
  selection: ApkgSelection;
  onChange: (selection: ApkgSelection) => void;
  /** 지금 설정으로 만든 행 (분리 결과·예문 수·예시 카드) */
  rows: ApkgRows | null;
  langs: LangPair;
}) {
  const splitCount = rows ? rows.splitFlags.filter(Boolean).length : 0;
  // 빼기로 한 카드도 장수는 그대로 보여 준다
  const reviewCount = rows ? rows.reviewFlags.filter(Boolean).length + rows.reviewSkipped : 0;
  const minDepth = Math.min(...parsed.decks.map((deck) => deck.path.length));
  const allSelected = parsed.decks.every((deck) => selection.deckIds.has(deck.id));
  const usedTypes = usedNotetypeIds(parsed, selection.deckIds);
  const notetypes = parsed.notetypes.filter((type) => usedTypes.has(type.id));

  function toggleDeck(deckId: string, checked: boolean) {
    const next = new Set(selection.deckIds);
    if (checked) next.add(deckId);
    else next.delete(deckId);
    onChange({ ...selection, deckIds: next });
  }

  function setRole(notetypeId: string, index: number, role: FieldRole) {
    const roles = setFieldRole(selection.mappings[notetypeId] ?? [], index, role);
    onChange({ ...selection, mappings: { ...selection.mappings, [notetypeId]: roles } });
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-extrabold text-ink">{t("가져올 덱")}</h3>
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              onChange({ ...selection, deckIds: allSelected ? new Set() : new Set(parsed.decks.map((deck) => deck.id)) })
            }
          >
            {allSelected ? t("모두 해제") : t("모두 선택")}
          </Button>
        </div>
        <ul className="flex flex-col gap-2">
          {parsed.decks.map((deck) => (
            <li
              key={deck.id}
              className="flex items-center gap-2.5"
              style={{ paddingLeft: `${(deck.path.length - minDepth) * 16}px` }}
            >
              <Checkbox
                id={`apkg-deck-${deck.id}`}
                checked={selection.deckIds.has(deck.id)}
                onCheckedChange={(checked) => toggleDeck(deck.id, checked === true)}
              />
              <Label htmlFor={`apkg-deck-${deck.id}`} className="min-w-0 flex-1 font-semibold break-words">
                {deck.label}
              </Label>
              <span className="shrink-0 rounded-full bg-surface-subtle px-2 py-0.5 text-xs font-bold text-ink-muted tabular-nums">
                {t("{0}개", { 0: formatNumber(deck.noteCount) })}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {notetypes.map((type) => (
        <section key={type.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5">
          <h3 className="text-sm font-extrabold text-ink">
            {t("필드 매핑 · {0}", { 0: type.name })}
            <span className="font-semibold text-ink-muted">{t("({0}개)", { 0: formatNumber(type.noteCount) })}</span>
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead className="text-xs font-bold text-ink-muted">
                <tr>
                  <th className="py-2 pr-3">{t("Anki 필드")}</th>
                  <th className="py-2 pr-3">{t("예시 (가장 긴 값 포함)")}</th>
                  <th className="w-40 py-2">{t("가져올 곳")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {type.fields.map((field, index) => (
                  <tr key={`${type.id}-${index}`} className="align-top">
                    <td className="py-2 pr-3 font-semibold text-ink">{field}</td>
                    <td className="max-w-72 py-2 pr-3 text-xs text-ink-muted">
                      {(type.samples[index] ?? []).length === 0 ? (
                        "—"
                      ) : (
                        <ul className="flex flex-col gap-1">
                          {type.samples[index].map((value, i) => (
                            <li key={i} className="line-clamp-2 break-words whitespace-pre-line" title={value}>
                              {value}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td className="py-2">
                      <SimpleSelect
                        aria-label={t("{0} 가져올 곳", { 0: field })}
                        value={selection.mappings[type.id]?.[index] ?? "none"}
                        options={ROLE_OPTIONS}
                        onValueChange={(value) => setRole(type.id, index, value as FieldRole)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-3">
            <Switch
              id="apkg-split"
              checked={selection.splitExamples}
              onCheckedChange={(checked) => onChange({ ...selection, splitExamples: checked })}
            />
            <Label htmlFor="apkg-split" className="font-bold">
              {t("뜻 안의 예문 분리")}
            </Label>
          </div>
          <p className="text-xs text-ink-muted">
            {t("뜻 필드에 섞인 예문 문장과 번역을 예문 칸으로 옮겨요. 예문이 섞인 노트가 있으면 자동으로 켜져요.")}
            {selection.splitExamples && rows && (
              <>
                {t("지금: 예문 분리 {0}장 · 확인 필요 {1}장", { 0: formatNumber(splitCount), 1: formatNumber(reviewCount) })}
                {selection.skipReview && reviewCount > 0 && t("(제외)")}
              </>
            )}
          </p>
        </div>

        {selection.splitExamples && reviewCount > 0 && (
          <div className="flex items-center gap-3">
            <Switch
              id="apkg-skip-review"
              checked={selection.skipReview}
              onCheckedChange={(checked) => onChange({ ...selection, skipReview: checked })}
            />
            <Label htmlFor="apkg-skip-review" className="font-bold">
              {t("확인 필요 카드 빼고 가져오기 ({0}장)", { 0: formatNumber(reviewCount) })}
            </Label>
          </div>
        )}

        {selection.splitExamples && rows && (
          <div className="flex flex-col gap-2">
            <p className="text-xs font-bold text-ink">{t("뜻 위치")}</p>
            <OptionButtons
              label={t("뜻 위치")}
              options={MEANING_POSITIONS.map((position) => ({
                value: position,
                label:
                  position === "auto"
                    ? t("{0} (감지: {1})", { 0: MEANING_POSITION_LABELS.auto, 1: MEANING_POSITION_LABELS[rows.meaningSide] })
                    : MEANING_POSITION_LABELS[position],
              }))}
              value={selection.meaningPosition}
              onChange={(value) => onChange({ ...selection, meaningPosition: value as MeaningPosition })}
            />
            <p className="text-xs text-ink-muted">
              {t("덱 전체를 보고 뜻이 예문 아래·위 중 어디에 있는지 정해요. 아래 예시 카드가 맞지 않으면 직접 고르세요(고른 쪽에서 뜻을 못 찾은 카드는 확인 필요로 남아요).")}
            </p>
          </div>
        )}

        {canPickExamples(langs) && (
          <div className="flex flex-col gap-2">
            <p className="text-xs font-bold text-ink">{t("카드당 예문")}</p>
            <OptionButtons
              label={t("카드당 예문")}
              options={APKG_EXAMPLE_LIMITS.map((limit) => ({
                value: limit === null ? "all" : String(limit),
                label: limit === null ? t("전체") : t("{0}개", { 0: limit }),
              }))}
              value={selection.maxExamples === null ? "all" : String(selection.maxExamples)}
              onChange={(value) => onChange({ ...selection, maxExamples: value === "all" ? null : Number(value) })}
            />
            <p className="text-xs text-ink-muted">
              {t("번역이 있고 단어가 들어간 사전식 예문부터 남기고, 번역이 먼저 적힌 대사형 예문은 뒤로 미뤄요.")}
              {rows && rows.examplePairs.before > 0 && (
                <>
                  {t("예문 {0}쌍 → {1}쌍", { 0: formatNumber(rows.examplePairs.before), 1: formatNumber(rows.examplePairs.after) })}
                </>
              )}
            </p>
          </div>
        )}

        {rows && <SampleCards rows={rows} />}
      </div>

      <div className="flex items-center gap-2">
        <Checkbox
          id="apkg-tags"
          checked={selection.tagsToNote}
          onCheckedChange={(checked) => onChange({ ...selection, tagsToNote: checked === true })}
        />
        <Label htmlFor="apkg-tags">{t("태그를 메모에 붙이기")}</Label>
      </div>
    </div>
  );
}
