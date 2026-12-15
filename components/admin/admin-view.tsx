"use client";

import { Bug } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/page-state";
import { PageBreadcrumb } from "@/components/layout/page-breadcrumb";
import { useAuth } from "@/contexts/AuthContext";
import { BREADCRUMB_LABELS, NICKNAME_FALLBACK } from "@/lib/constants";
import { loadBugReports } from "@/lib/data";
import { formatNumber } from "@/lib/format";
import type { BugReport } from "@/lib/types";

const dateFormat = new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Seoul" });

function reporterName(report: BugReport): string {
  const name = report.nickname || NICKNAME_FALLBACK;
  return report.is_anonymous ? `${name} (게스트)` : name;
}

/** 관리자 화면: 오류 제보 목록. 관리자가 아니면 메인으로 보낸다 (읽기는 DB 함수가 다시 막음) */
export function AdminView() {
  const { isAdmin } = useAuth();
  const router = useRouter();
  const [reports, setReports] = useState<BugReport[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (isAdmin === false) router.replace("/");
  }, [isAdmin, router]);

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    loadBugReports().then(
      (data) => active && setReports(data),
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
  }, [isAdmin, attempt]);

  if (!isAdmin) return <LoadingState />;
  const heading = (
    <>
      <PageBreadcrumb items={[{ label: BREADCRUMB_LABELS.admin }]} />
      <h1 className="text-2xl font-extrabold tracking-tight text-ink">
        오류 제보
        {reports && <span className="ml-2 text-primary tabular-nums">{formatNumber(reports.length)}</span>}
      </h1>
    </>
  );
  if (failed) {
    return (
      <div className="flex flex-col gap-6">
        {heading}
        <ErrorState
          onRetry={() => {
            setFailed(false);
            setAttempt((value) => value + 1);
          }}
        />
      </div>
    );
  }
  if (reports === null) {
    return (
      <div className="flex flex-col gap-6">
        {heading}
        <LoadingState />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {heading}
      {reports.length === 0 ? (
        <EmptyState icon={Bug} title="아직 들어온 제보가 없어요" />
      ) : (
        <ul className="flex flex-col gap-3">
          {reports.map((report) => (
            <li key={report.id} className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                <span className="font-bold text-ink">{reporterName(report)}</span>
                <time dateTime={report.created_at} className="tabular-nums">
                  {dateFormat.format(new Date(report.created_at))}
                </time>
                {report.page && <span className="rounded-full bg-surface-subtle px-2 py-0.5 font-semibold">{report.page}</span>}
              </div>
              <p className="text-sm whitespace-pre-wrap break-words text-ink">{report.content}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
