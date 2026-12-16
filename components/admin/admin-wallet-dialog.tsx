"use client";

import { cn } from "cn";
import { ReceiptText } from "lucide-react";
import { useCallback } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/page-state";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NICKNAME_FALLBACK, WALLET_REASON_LABELS } from "@/lib/constants";
import { loadAdminWallet } from "@/lib/data";
import { formatNumber } from "@/lib/format";
import type { AdminUser } from "@/lib/types";
import { ADMIN_DATE_FORMAT, signedNumber } from "./admin-format";
import { useAdminList } from "./use-admin-list";

/** 관리자 사용자 내역 창: 코인 · XP 증감 최근 100건 */
export function AdminWalletDialog({ user, onClose }: { user: AdminUser | null; onClose: () => void }) {
  return (
    <Dialog open={user !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>코인 · XP 내역</DialogTitle>
          <DialogDescription>
            {user &&
              `${user.nickname || NICKNAME_FALLBACK} · 지금 코인 ${formatNumber(user.coins)} · XP ${formatNumber(user.xp)} · 최근 100건`}
          </DialogDescription>
        </DialogHeader>
        {user && <WalletList userId={user.id} />}
      </DialogContent>
    </Dialog>
  );
}

function WalletList({ userId }: { userId: string }) {
  const load = useCallback(() => loadAdminWallet(userId), [userId]);
  const { rows, failed, retry } = useAdminList(load);

  if (failed) return <ErrorState onRetry={retry} />;
  if (rows === null) return <LoadingState />;
  if (rows.length === 0) return <EmptyState icon={ReceiptText} title="아직 내역이 없어요" />;

  return (
    <ul className="flex flex-col divide-y divide-border">
      {rows.map((row) => (
        <li key={row.id} className="flex items-center gap-3 py-2.5 text-sm">
          <span className="min-w-0 flex-1 truncate font-semibold text-ink">
            {WALLET_REASON_LABELS[row.reason as keyof typeof WALLET_REASON_LABELS] ?? row.reason}
          </span>
          <time dateTime={row.created_at} className="shrink-0 text-xs text-ink-muted tabular-nums">
            {ADMIN_DATE_FORMAT.format(new Date(row.created_at))}
          </time>
          <span
            className={cn(
              "w-24 shrink-0 text-right font-bold tabular-nums",
              row.amount < 0 ? "text-ink-muted" : row.currency === "coin" ? "text-coin-ink" : "text-xp-ink",
            )}
          >
            {signedNumber(row.amount)} {row.currency === "coin" ? "코인" : "XP"}
          </span>
        </li>
      ))}
    </ul>
  );
}
