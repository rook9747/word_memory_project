"use client";

import { TitleBadge } from "@/components/achievements/title-badge";
import { PageBreadcrumb } from "@/components/layout/page-breadcrumb";
import { cn } from "cn";
import { ChevronDown, Loader2, Trophy } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/page-state";
import { ProfileIcon } from "@/components/profile/profile-icon";
import { Podium } from "@/components/rank/podium";
import { RankProfileDialog } from "@/components/rank/profile-dialog";
import { TierBadge } from "@/components/rank/tier-badge";
import { useAuth } from "@/contexts/AuthContext";
import { BREADCRUMB_LABELS, LEADERBOARD_SIZE, NICKNAME_FALLBACK, XP_TIERS } from "@/lib/constants";
import { loadLeaderboard, loadLeaderboardPage, loadMonthlyLeaderboard, toUserMessage } from "@/lib/data";
import { formatNumber } from "@/lib/format";
import { tierOf } from "@/lib/rank";
import type { LeaderboardRow } from "@/lib/types";
import { t } from "@/lib/i18n";

/** 내 티어: 배지 · XP · 다음 티어까지 막대 · 순위 · 티어 기준 */
function MyTierCard({ xp, me, nickname }: { xp: number; me: LeaderboardRow | null; nickname: string }) {
  const { tier, next, progress } = tierOf(xp);
  return (
    <section aria-label={t("내 티어")} className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <TierBadge xp={xp} large />
          <span className="text-2xl font-extrabold text-ink tabular-nums">{formatNumber(xp)} XP</span>
        </div>
        <span className="text-sm font-bold text-ink-muted tabular-nums">
          {me ? (
            <>
              {t("전체 {0}명 중", { 0: formatNumber(me.total) })}{" "}<span className="text-primary">{t("{0}위", { 0: formatNumber(me.rank) })}</span>
            </>
          ) : (
            t("아직 순위가 없어요")
          )}
        </span>
      </div>
      <div className="flex flex-col gap-1.5">
        <div
          role="progressbar"
          aria-label={next ? t("다음 티어 {0}까지", { 0: next.label }) : t("최고 티어")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          className="h-2 overflow-hidden rounded-full bg-surface-subtle"
        >
          <div className="h-full rounded-full bg-primary" style={{ width: `${progress * 100}%` }} />
        </div>
        <p className="text-xs text-ink-muted tabular-nums">
          {next
            ? t("다음 티어 {0}까지 {1} XP 남았어요.", { 0: next.label, 1: formatNumber(next.minXp - xp) })
            : t("가장 높은 티어 {0}예요.", { 0: tier.label })}
          {!me && t(" 복습하면 XP가 쌓여 순위표에 올라가요.")}
        </p>
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-subtle" aria-label={t("티어 기준")}>
        {XP_TIERS.map((item) => (
          <li key={item.key} className={cn("tabular-nums", item.key === tier.key && "font-bold text-ink")}>
            {item.label} {formatNumber(item.minXp)}+
          </li>
        ))}
      </ul>
      {!nickname.trim() && (
        <p className="text-xs text-ink-muted">
          {t("닉네임을 정하면 순위표에 이름이 보여요.")}
          <Link href="/me" className="font-bold whitespace-nowrap text-primary hover:underline">
            {t("내 프로필에서 정하기 →")}
          </Link>
        </p>
      )}
    </section>
  );
}

/** 순위표 한 줄. 누르면 그 사람의 프로필 창 */
function LeaderboardItem({ row, onOpen }: { row: LeaderboardRow; onOpen: (row: LeaderboardRow) => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(row)}
        className={cn(
          "flex w-full items-center gap-3 px-4 py-3 text-left outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
          row.is_me ? "bg-primary-soft hover:bg-primary-soft/70" : "hover:bg-surface-subtle",
        )}
      >
        <span className="w-8 shrink-0 text-center text-sm font-extrabold text-ink tabular-nums">{row.rank}</span>
        <ProfileIcon icon={row.icon} className="size-9" />
        {/* 휴대폰에서는 이름이 잘리지 않게 티어를 이름 아래로 */}
        <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5 sm:flex-row sm:items-center sm:gap-3">
          <span className="flex w-full min-w-0 items-center gap-1.5 sm:flex-1">
            <TitleBadge titleKey={row.title_key} />
            <span className="truncate text-sm font-bold text-ink">{row.nickname || NICKNAME_FALLBACK}</span>
            {row.is_me && (
              <span className="shrink-0 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-on-primary">
                {t("나")}
              </span>
            )}
          </span>
          <TierBadge xp={row.xp} />
        </span>
        <span className="w-20 shrink-0 text-right text-sm font-extrabold text-ink tabular-nums">
          {formatNumber(row.xp)} XP
        </span>
        <span className="sr-only">{t(", 프로필 보기")}</span>
      </button>
    </li>
  );
}

const BOARDS = [
  { key: "all", label: t("전체") },
  { key: "month", label: t("이번 달") },
] as const;
type Board = (typeof BOARDS)[number]["key"];

/** XP 랭크: 전체(쌓인 XP) · 이번 달(이번 달에 얻은 XP) 탭, 내 티어 · 순위표(위 50명, 50위 밖이면 내 줄을 아래에) */
export function RankView() {
  const { profile } = useAuth();
  const [board, setBoard] = useState<Board>("all");
  const [rows, setRows] = useState<LeaderboardRow[] | null>(null);
  // 전체 순위 '더보기'로 이어 붙인 줄 (51위부터)
  const [more, setMore] = useState<LeaderboardRow[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<LeaderboardRow | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    (board === "month" ? loadMonthlyLeaderboard() : loadLeaderboard()).then(
      (data) => active && setRows(data),
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
  }, [attempt, board]);

  if (!profile) return null;
  const heading = (
    <>
      <PageBreadcrumb items={[{ label: BREADCRUMB_LABELS.rank }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">{t("XP 랭크")}</h1>
        <div className="flex items-center gap-1.5" role="group" aria-label={t("순위 기간")}>
          {BOARDS.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={board === item.key}
              onClick={() => {
                if (board === item.key) return;
                setBoard(item.key);
                setRows(null);
                setMore([]);
                setFailed(false);
              }}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors",
                board === item.key
                  ? "border-primary bg-primary text-on-primary"
                  : "border-border bg-surface text-ink-muted hover:text-ink",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
  if (failed) {
    return (
      <>
        {heading}
        <ErrorState
          onRetry={() => {
            setFailed(false);
            setAttempt((value) => value + 1);
          }}
        />
      </>
    );
  }
  if (rows === null) {
    return (
      <>
        {heading}
        <LoadingState />
      </>
    );
  }

  const me = rows.find((row) => row.is_me) ?? null;
  const top = rows.slice(0, LEADERBOARD_SIZE);
  const list = [...top, ...more];
  // 50위 밖이면 함수가 내 줄을 맨 뒤에 하나 더 준다 (더보기로 내 줄이 나오면 따로 안 보임)
  const lastRow = rows.length > LEADERBOARD_SIZE ? rows[rows.length - 1] : null;
  const outside = lastRow && !more.some((row) => row.is_me) ? lastRow : null;
  const total = rows[0]?.total ?? 0;
  const canLoadMore = board === "all" && list.length < total;

  async function handleLoadMore() {
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      const next = await loadLeaderboardPage(list.length, LEADERBOARD_SIZE);
      setMore((prev) => [...prev, ...next]);
    } catch (error) {
      toast.error(toUserMessage(error, t("순위를 더 불러오지 못했어요.")));
    } finally {
      setLoadingMore(false);
    }
  }

  function openProfile(row: LeaderboardRow) {
    setSelected(row);
    setProfileOpen(true);
  }

  return (
    <div className="flex flex-col gap-6">
      {heading}
      {top.length > 0 && <Podium rows={top} paused={profileOpen} onOpen={openProfile} />}
      {board === "all" ? (
        <MyTierCard xp={me?.xp ?? profile.xp} me={me} nickname={profile.nickname} />
      ) : (
        <p className="rounded-2xl border border-border bg-surface px-5 py-4 text-sm text-ink-muted">
          {me ? (
            <>
              {t("이번 달")}{" "}<span className="font-bold text-primary tabular-nums">{t("{0}위", { 0: formatNumber(me.rank) })}</span> ·{" "}
              <span className="tabular-nums">{formatNumber(me.xp)} XP</span>
            </>
          ) : (
            t("이번 달에는 아직 얻은 XP가 없어요.")
          )}{t("달이 끝나면 1~3등은 업적 ‘월간 XP 3위 안에 들기’, 1등은 ‘월간 XP 1등’을 받을 수 있어요.")}
        </p>
      )}
      <section className="flex flex-col gap-3">
        <h2 className="text-base font-extrabold text-ink">{board === "month" ? t("이번 달 순위") : t("전체 순위")}</h2>
        {top.length === 0 ? (
          <EmptyState
            icon={Trophy}
            title={t("아직 순위표에 오른 사람이 없어요")}
            description={t("복습으로 XP를 모으면 순위표에 올라가요.")}
          />
        ) : (
          <ol className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
            {list.map((row, index) => (
              <LeaderboardItem key={index} row={row} onOpen={openProfile} />
            ))}
            {outside && (
              <>
                <li aria-hidden className="px-4 py-1 text-center text-ink-subtle">
                  ⋯
                </li>
                <LeaderboardItem row={outside} onOpen={openProfile} />
              </>
            )}
          </ol>
        )}
        {canLoadMore && (
          <Button variant="outline" className="w-full rounded-xl" disabled={loadingMore} onClick={() => void handleLoadMore()}>
            {loadingMore ? <Loader2 className="animate-spin" aria-hidden /> : <ChevronDown aria-hidden />}
            {t("더보기")}
            <span className="text-ink-muted tabular-nums">
              {t("({0} / {1}명)", { 0: formatNumber(list.length), 1: formatNumber(total) })}
            </span>
          </Button>
        )}
      </section>
      <RankProfileDialog row={selected} open={profileOpen} onOpenChange={setProfileOpen} />
    </div>
  );
}
