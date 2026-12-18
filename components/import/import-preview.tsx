"use client";

import { cn } from "cn";
import { ArrowLeftRight } from "lucide-react";
import { useMemo, useState } from "react";
import { SimpleSelect, type SelectOption } from "@/components/common/simple-select";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { formatNumber } from "@/lib/format";
import { ISSUE_LABELS, type ColumnMapping, type PreviewResult, type PreviewRow } from "@/lib/import/parse";
import { t } from "@/lib/i18n";

const NONE = "none";
const PAGE = 300;

type Filter = "all" | "problems" | "split" | "review" | "update";
export type RowTag = { split: boolean; review: boolean };

/** 갱신하는 행: 바뀐 칸 아래에 이전 값을 작게 보여준다 */
function Cell({ value, previous, className }: { value: string | null; previous?: string | null; className?: string }) {
  const changed = previous !== undefined && (previous ?? "") !== (value ?? "");
  return (
    <td className={cn("max-w-56 px-3 py-2 align-top", className)}>
      <span className="line-clamp-2 break-words whitespace-pre-line">{value || (changed ? "—" : "")}</span>
      {changed && (
        <span className="mt-1 line-clamp-2 block text-[11px] break-words whitespace-pre-line text-ink-subtle line-through">
          {previous || "—"}
        </span>
      )}
    </td>
  );
}

/** 열 지정(단어·뜻·예문·메모), 단어↔뜻 바꾸기, 오류 줄 표시, 갱신할 카드 이전·이후 값 */
export function ImportPreview({
  preview,
  columns,
  sampleRow,
  mapping,
  onMappingChange,
  hasHeader,
  onHasHeaderChange,
  fixedColumns = false,
  notes = [],
  rowTags,
  updateExisting = false,
  onUpdateExistingChange,
}: {
  preview: PreviewResult;
  columns: number;
  sampleRow: readonly string[] | undefined;
  mapping: ColumnMapping;
  onMappingChange: (mapping: ColumnMapping) => void;
  hasHeader: boolean;
  onHasHeaderChange: (value: boolean) => void;
  /** 열이 이미 정해진 경우(.apkg 필드 매핑): 열 지정·제목 줄 옵션을 숨긴다 */
  fixedColumns?: boolean;
  /** 미리보기 위에 함께 보여줄 안내 (예: 건너뛴 클로즈 노트 수) */
  notes?: string[];
  /** preview.rows와 같은 순서: 예문을 나눈 행·확인이 필요한 행 (.apkg) */
  rowTags?: readonly RowTag[];
  updateExisting?: boolean;
  onUpdateExistingChange?: (value: boolean) => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [limit, setLimit] = useState(PAGE);

  const tagByRow = useMemo(() => {
    const map = new Map<PreviewRow, RowTag>();
    if (rowTags) preview.rows.forEach((row, index) => rowTags[index] && map.set(row, rowTags[index]));
    return map;
  }, [preview.rows, rowTags]);
  const splitCount = rowTags?.filter((tag) => tag.split).length ?? 0;
  const reviewCount = rowTags?.filter((tag) => tag.review).length ?? 0;

  const columnOptions: SelectOption[] = Array.from({ length: Math.max(columns, 2) }, (_, index) => {
    const sample = sampleRow?.[index]?.slice(0, 16);
    return { value: String(index), label: t("{0}열{1}", { 0: index + 1, 1: sample ? `: ${sample}` : "" }) };
  });
  const optionalOptions: SelectOption[] = [{ value: NONE, label: t("없음") }, ...columnOptions];

  const field = (key: keyof ColumnMapping, label: string, optional: boolean) => (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={`map-${key}`}>{label}</Label>
      <SimpleSelect
        id={`map-${key}`}
        value={mapping[key] === null ? NONE : String(mapping[key])}
        options={optional ? optionalOptions : columnOptions}
        onValueChange={(value) =>
          onMappingChange({ ...mapping, [key]: value === NONE ? null : Number(value) } as ColumnMapping)
        }
      />
    </div>
  );

  const rows = preview.rows.filter((row) => {
    if (filter === "problems") return row.status === "error" || row.status === "skip";
    if (filter === "split") return tagByRow.get(row)?.split ?? false;
    if (filter === "review") return tagByRow.get(row)?.review ?? false;
    if (filter === "update") return row.status === "update";
    return true;
  });
  const shown = rows.slice(0, limit);

  const filters: { key: Filter; label: string; count?: number; visible: boolean }[] = [
    { key: "all", label: t("전체"), visible: true },
    {
      key: "problems",
      label: t("오류·건너뜀"),
      count: preview.errorCount + preview.skippedCount,
      visible: preview.errorCount + preview.skippedCount > 0,
    },
    { key: "update", label: t("갱신"), count: preview.updates.length, visible: preview.updates.length > 0 },
    { key: "split", label: t("예문이 분리된 카드"), count: splitCount, visible: splitCount > 0 },
    { key: "review", label: t("확인 필요"), count: reviewCount, visible: reviewCount > 0 },
  ];

  return (
    <section className="flex flex-col gap-4">
      {!fixedColumns && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="grid w-full min-w-0 grid-cols-2 gap-3 md:w-auto md:flex-1 md:grid-cols-4">
            {field("front", t("단어 열"), false)}
            {field("back", t("뜻 열"), false)}
            {field("example", t("예문 열 (선택)"), true)}
            {field("note", t("메모 열 (선택)"), true)}
          </div>
          <Button
            variant="outline"
            onClick={() => onMappingChange({ ...mapping, front: mapping.back, back: mapping.front })}
            data-icon="inline-start"
          >
            <ArrowLeftRight />
            {t("단어↔뜻 바꾸기")}
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="rounded-full bg-primary-soft px-3 py-1 text-primary tabular-nums">
            {t("저장할 카드 {0}장", { 0: formatNumber(preview.valid.length) })}
          </span>
          {preview.updates.length > 0 && (
            <span className="rounded-full bg-xp-soft px-3 py-1 text-xp-ink tabular-nums">
              {t("갱신할 카드 {0}장", { 0: formatNumber(preview.updates.length) })}
            </span>
          )}
          {preview.errorCount > 0 && (
            <span className="rounded-full bg-streak-soft px-3 py-1 text-coin-ink tabular-nums">
              {t("오류 {0}줄", { 0: formatNumber(preview.errorCount) })}
            </span>
          )}
          {preview.skippedCount > 0 && (
            <span className="rounded-full bg-surface-subtle px-3 py-1 text-ink-muted tabular-nums">
              {t("이미 있어서 건너뜀 {0}줄", { 0: formatNumber(preview.skippedCount) })}
            </span>
          )}
          {notes.map((note) => (
            <span key={note} className="rounded-full bg-surface-subtle px-3 py-1 text-ink-muted tabular-nums">
              {note}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {!fixedColumns && (
            <div className="flex items-center gap-2">
              <Checkbox
                id="has-header"
                checked={hasHeader}
                onCheckedChange={(checked) => onHasHeaderChange(checked === true)}
              />
              <Label htmlFor="has-header">{t("첫 줄은 제목 줄")}</Label>
            </div>
          )}
          {onUpdateExistingChange && (
            <div className="flex items-center gap-2">
              <Checkbox
                id="update-existing"
                checked={updateExisting}
                onCheckedChange={(checked) => onUpdateExistingChange(checked === true)}
              />
              <Label htmlFor="update-existing">{t("이미 있는 단어는 뜻·예문·메모 갱신")}</Label>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("미리보기 필터")}>
        {filters
          .filter((item) => item.visible)
          .map((item) => (
            <Button
              key={item.key}
              size="sm"
              variant={filter === item.key ? "default" : "outline"}
              aria-pressed={filter === item.key}
              onClick={() => {
                setFilter(item.key);
                setLimit(PAGE);
              }}
            >
              {item.label}
              {item.count !== undefined && <span className="tabular-nums">{formatNumber(item.count)}</span>}
            </Button>
          ))}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-border bg-surface-subtle text-xs font-bold text-ink-muted">
            <tr>
              <th className="w-14 px-3 py-2.5">{t("줄")}</th>
              <th className="px-3 py-2.5">{t("단어")}</th>
              <th className="px-3 py-2.5">{t("뜻")}</th>
              <th className="px-3 py-2.5">{t("예문")}</th>
              <th className="px-3 py-2.5">{t("메모")}</th>
              <th className="w-32 px-3 py-2.5">{t("상태")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {shown.map((row) => {
              const tag = tagByRow.get(row);
              const previous = row.status === "update" ? row.previous : undefined;
              return (
                <tr
                  key={row.line}
                  className={cn(
                    row.status === "error" && "bg-streak-soft",
                    row.status === "skip" && "text-ink-subtle",
                    tag?.review && row.status !== "error" && "bg-coin-soft",
                  )}
                >
                  <td className="px-3 py-2 align-top text-xs text-ink-subtle tabular-nums">{row.line}</td>
                  <td className="max-w-48 truncate px-3 py-2 align-top font-semibold">{row.front || "—"}</td>
                  <Cell value={row.back} previous={previous?.back} />
                  <Cell value={row.example} previous={previous ? previous.example : undefined} className="text-xs text-ink-muted" />
                  <Cell value={row.note} previous={previous ? previous.note : undefined} className="text-xs text-ink-muted" />
                  <td className="px-3 py-2 align-top text-xs font-bold">
                    {row.status === "ok" ? (
                      <span className="text-success-ink">{t("저장")}</span>
                    ) : row.status === "update" ? (
                      <span className="text-xp-ink">{t("갱신")}</span>
                    ) : (
                      <span className={row.status === "error" ? "text-coin-ink" : "text-ink-muted"}>
                        {row.issues.map((issue) => ISSUE_LABELS[issue]).join(", ")}
                      </span>
                    )}
                    {tag?.split && <span className="mt-0.5 block font-semibold text-ink-muted">{t("예문 분리")}</span>}
                    {tag?.review && <span className="mt-0.5 block text-coin-ink">{t("확인 필요")}</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && <p className="px-4 py-6 text-center text-sm text-ink-muted">{t("표시할 줄이 없어요.")}</p>}
      </div>
      {rows.length > limit && (
        <Button variant="secondary" className="self-center" onClick={() => setLimit((value) => value + PAGE)}>
          {t("{0}줄 더 보기", { 0: formatNumber(rows.length - limit) })}
        </Button>
      )}
    </section>
  );
}
