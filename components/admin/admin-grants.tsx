"use client";

import { cn } from "cn";
import { Gift } from "lucide-react";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/page-state";
import { NICKNAME_FALLBACK } from "@/lib/constants";
import { loadAdminGrants } from "@/lib/data";
import { ADMIN_DATE_FORMAT, signedNumber } from "./admin-format";
import { useAdminList } from "./use-admin-list";

function Amount({ value, unit, tone }: { value: number; unit: string; tone: string }) {
  if (value === 0) return null;
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold tabular-nums", value < 0 ? "bg-surface-subtle text-ink-muted" : tone)}>
      {signedNumber(value)} {unit}
    </span>
  );
}

/** 관리자 화면 '지급 기록' 탭: 누가 누구에게 얼마를 왜 줬는지 최신순 */
export function AdminGrants() {
  const { rows: grants, failed, retry } = useAdminList(loadAdminGrants);

  if (failed) return <ErrorState onRetry={retry} />;
  if (grants === null) return <LoadingState />;
  if (grants.length === 0) return <EmptyState icon={Gift} title="아직 지급한 기록이 없어요" />;

  return (
    <ul className="flex flex-col gap-3">
      {grants.map((grant) => (
        <li key={grant.id} className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-ink">{grant.target_nickname || NICKNAME_FALLBACK}</span>
            <span className="truncate text-xs text-ink-muted">{grant.target_email}</span>
            <Amount value={grant.coins} unit="코인" tone="bg-coin-soft text-coin-ink" />
            <Amount value={grant.xp} unit="XP" tone="bg-xp-soft text-xp-ink" />
          </div>
          <p className="text-sm break-words text-ink">{grant.memo}</p>
          <div className="flex flex-wrap gap-x-3 text-xs text-ink-muted">
            <span>지급: {grant.admin_nickname || NICKNAME_FALLBACK}</span>
            <time dateTime={grant.created_at} className="tabular-nums">
              {ADMIN_DATE_FORMAT.format(new Date(grant.created_at))}
            </time>
          </div>
        </li>
      ))}
    </ul>
  );
}
