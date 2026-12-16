"use client";

import { cn } from "cn";
import { Bug, CircleCheck, LoaderCircle, Undo2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/page-state";
import { Button } from "@/components/ui/button";
import { ADMIN_REPORT_FILTERS, NICKNAME_FALLBACK } from "@/lib/constants";
import { loadBugReports, setBugReportResolved, toUserMessage } from "@/lib/data";
import { formatNumber } from "@/lib/format";
import type { BugReport } from "@/lib/types";
import { ADMIN_DATE_FORMAT } from "./admin-format";
import { useAdminList } from "./use-admin-list";

type Filter = (typeof ADMIN_REPORT_FILTERS)[number]["value"];

function reporterName(report: BugReport): string {
  const name = report.nickname || NICKNAME_FALLBACK;
  return report.is_anonymous ? `${name} (게스트)` : name;
}

/** 관리자 화면 '오류 제보' 탭: 최신순, 미처리 · 처리됨 · 전체로 거르고 처리 완료 표시 */
export function AdminReports() {
  const { rows: reports, setRows, failed, retry } = useAdminList(loadBugReports);
  const [filter, setFilter] = useState<Filter>("open");
  const [savingId, setSavingId] = useState<string | null>(null);

  if (failed) return <ErrorState onRetry={retry} />;
  if (reports === null) return <LoadingState />;

  const openCount = reports.filter((report) => !report.resolved_at).length;
  const counts: Record<Filter, number> = { open: openCount, resolved: reports.length - openCount, all: reports.length };
  const shown = reports.filter((report) =>
    filter === "all" ? true : filter === "open" ? !report.resolved_at : Boolean(report.resolved_at),
  );

  async function toggle(report: BugReport) {
    if (savingId) return;
    const resolve = !report.resolved_at;
    setSavingId(report.id);
    try {
      const at = await setBugReportResolved(report.id, resolve);
      setRows((rows) => rows && rows.map((row) => (row.id === report.id ? { ...row, resolved_at: at } : row)));
      toast.success(resolve ? "처리 완료로 표시했어요." : "미처리로 되돌렸어요.");
    } catch (error) {
      toast.error(toUserMessage(error, "바꾸지 못했어요."));
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="제보 거르기">
        {ADMIN_REPORT_FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setFilter(item.value)}
            aria-pressed={filter === item.value}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm font-bold transition-colors",
              filter === item.value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-surface text-ink-muted hover:text-ink",
            )}
          >
            {item.label} <span className="tabular-nums">{formatNumber(counts[item.value])}</span>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <EmptyState icon={Bug} title={filter === "open" ? "처리할 제보가 없어요" : "제보가 없어요"} />
      ) : (
        <ul className="flex flex-col gap-3">
          {shown.map((report) => (
            <li
              key={report.id}
              className={cn(
                "flex flex-col gap-2 rounded-2xl border border-border bg-surface p-5",
                report.resolved_at && "bg-surface-subtle",
              )}
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                <span className="font-bold text-ink">{reporterName(report)}</span>
                <time dateTime={report.created_at} className="tabular-nums">
                  {ADMIN_DATE_FORMAT.format(new Date(report.created_at))}
                </time>
                {report.page && <span className="rounded-full bg-surface-subtle px-2 py-0.5 font-semibold">{report.page}</span>}
                {report.resolved_at && (
                  <span className="inline-flex items-center gap-1 font-semibold text-primary">
                    <CircleCheck className="size-3.5" aria-hidden />
                    처리됨 · {ADMIN_DATE_FORMAT.format(new Date(report.resolved_at))}
                  </span>
                )}
              </div>
              <p className="text-sm whitespace-pre-wrap break-words text-ink">{report.content}</p>
              <Button
                size="sm"
                variant={report.resolved_at ? "ghost" : "outline"}
                className="self-end"
                onClick={() => void toggle(report)}
                disabled={savingId !== null}
                data-icon="inline-start"
              >
                {savingId === report.id ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : report.resolved_at ? (
                  <Undo2 className="size-4" />
                ) : (
                  <CircleCheck className="size-4" />
                )}
                {report.resolved_at ? "되돌리기" : "처리 완료"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
