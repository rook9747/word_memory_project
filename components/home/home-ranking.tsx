"use client";

import { cn } from "cn";
import { Crown } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { TitleBadge } from "@/components/achievements/title-badge";
import { ProfileIcon } from "@/components/profile/profile-icon";
import { TierBadge } from "@/components/rank/tier-badge";
import { NICKNAME_FALLBACK } from "@/lib/constants";
import { loadLeaderboard } from "@/lib/data";
import { formatNumber } from "@/lib/format";
import type { LeaderboardRow } from "@/lib/types";
import { t } from "@/lib/i18n";

const HOME_RANKING_SIZE = 3;
// 1 · 2 · 3등 왕관 색
const RANK_TONE: Record<number, string> = {
  1: "bg-coin-soft text-coin-ink",
  2: "bg-surface-subtle text-ink-muted",
  3: "bg-streak-soft text-streak",
};

/** 홈 'XP 랭킹': 1 · 2 · 3등 카드. 전체 순위는 XP 랭크 화면에서 */
export function HomeRanking() {
  const [rows, setRows] = useState<LeaderboardRow[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    loadLeaderboard().then(
      (data) => active && setRows(data.slice(0, HOME_RANKING_SIZE)),
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
  }, []);

  // 순위를 못 읽거나 아직 아무도 없으면 이 칸만 숨긴다
  if (failed || (rows !== null && rows.length === 0)) return null;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold text-ink">{t("XP 랭킹")}</h2>
        <Link href="/rank" className="text-sm font-semibold text-ink-muted hover:text-primary">
          {t("전체 순위 →")}
        </Link>
      </div>
      <ul className="grid gap-3 md:grid-cols-3">
        {rows === null
          ? Array.from({ length: HOME_RANKING_SIZE }, (_, index) => (
              <li key={index} className="h-[84px] animate-pulse rounded-2xl border border-border bg-surface" />
            ))
          : rows.map((row) => (
              <li
                key={`${row.rank}-${row.nickname}-${row.xp}`}
                className={cn(
                  "flex items-center gap-3 rounded-2xl border bg-surface p-4",
                  row.is_me ? "border-primary" : "border-border",
                )}
              >
                <span
                  className={cn(
                    "flex size-9 shrink-0 flex-col items-center justify-center rounded-xl text-sm font-extrabold tabular-nums",
                    RANK_TONE[row.rank] ?? RANK_TONE[3],
                  )}
                >
                  {row.rank === 1 ? <Crown className="size-4" aria-label={t("1등")} /> : row.rank}
                </span>
                <ProfileIcon icon={row.icon} className="size-11" />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="flex min-w-0 items-center gap-1.5 text-sm font-bold text-ink">
                    <TitleBadge titleKey={row.title_key} />
                    <span className="truncate">{row.nickname || NICKNAME_FALLBACK}</span>
                    {row.is_me && <span className="shrink-0 text-xs text-primary">{t("(나)")}</span>}
                  </p>
                  <div className="flex items-center gap-2">
                    <TierBadge xp={row.xp} />
                    <span className="text-xs font-semibold text-ink-muted tabular-nums">{formatNumber(row.xp)} XP</span>
                  </div>
                </div>
              </li>
            ))}
      </ul>
    </section>
  );
}
