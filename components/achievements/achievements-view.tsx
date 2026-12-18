"use client";

import { cn } from "cn";
import { Check, CheckCheck, Coins, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { TitleBadge, titleLabel } from "@/components/achievements/title-badge";
import { ErrorState, LoadingState } from "@/components/common/page-state";
import { PageBreadcrumb } from "@/components/layout/page-breadcrumb";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { ACHIEVEMENT_CATEGORIES, ACHIEVEMENTS, BREADCRUMB_LABELS } from "@/lib/constants";
import { claimAchievement, claimAllAchievements, loadAchievements, toUserMessage } from "@/lib/data";
import { formatNumber } from "@/lib/format";
import type { Achievement } from "@/lib/types";
import { t } from "@/lib/i18n";

function AchievementCard({
  achievement,
  busy,
  onClaim,
}: {
  achievement: Achievement;
  busy: boolean;
  onClaim: () => void;
}) {
  const info = ACHIEVEMENTS[achievement.key];
  const done = achievement.progress >= achievement.target;
  return (
    <li
      className={cn(
        "flex flex-col gap-3 rounded-2xl border bg-surface p-5",
        achievement.claimed ? "border-border opacity-70" : done ? "border-primary" : "border-border",
      )}
    >
      <div className="flex flex-col gap-1.5">
        <p className="text-sm leading-snug font-bold break-keep text-ink">{info?.label ?? achievement.key}</p>
        {achievement.has_title && (
          <div className="flex items-center gap-1.5 text-xs text-ink-muted">
            {t("칭호")}{" "}<TitleBadge titleKey={achievement.key} />
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        <div
          className="h-2 flex-1 overflow-hidden rounded-full bg-surface-subtle"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={achievement.target}
          aria-valuenow={achievement.progress}
          aria-label={t("{0} 진행도", { 0: info?.label ?? achievement.key })}
        >
          <div
            className={cn("h-full rounded-full", done ? "bg-success" : "bg-primary")}
            style={{ width: `${(achievement.progress / achievement.target) * 100}%` }}
          />
        </div>
        <span className="text-xs font-semibold text-ink-muted tabular-nums">
          {formatNumber(achievement.progress)}/{formatNumber(achievement.target)}
        </span>
      </div>
      <div className="mt-auto flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
          {achievement.coin > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-coin-soft px-2 py-0.5 text-coin-ink">
              <Coins className="size-3.5" aria-hidden />
              {formatNumber(achievement.coin)}
            </span>
          )}
          {achievement.xp > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-xp-soft px-2 py-0.5 text-xp-ink">
              <Sparkles className="size-3.5" aria-hidden />
              {formatNumber(achievement.xp)} XP
            </span>
          )}
        </div>
        {achievement.claimed ? (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-success-ink">
            <Check className="size-4" aria-hidden />
            {t("완료")}
          </span>
        ) : (
          <Button size="sm" disabled={!done || busy} onClick={onClaim}>
            {t("보상 받기")}
          </Button>
        )}
      </div>
    </li>
  );
}

const achievementOrder = Object.keys(ACHIEVEMENTS);

/** 업적: 분류별 카드 · 진행도 · 보상 받기 (칭호가 있는 업적은 받으면 칭호도 생김) */
export function AchievementsView() {
  const { refreshProfile } = useAuth();
  const [achievements, setAchievements] = useState<Achievement[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [claiming, setClaiming] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadAchievements().then(
      (data) => active && setAchievements(data),
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  async function handleClaim(achievement: Achievement) {
    if (claiming) return;
    setClaiming(achievement.key);
    try {
      const result = await claimAchievement(achievement.key);
      setAchievements(
        (list) => list?.map((item) => (item.key === achievement.key ? { ...item, claimed: true } : item)) ?? null,
      );
      const reward = [
        result.coin > 0 && t("{0}코인", { 0: formatNumber(result.coin) }),
        result.xp > 0 && `${formatNumber(result.xp)}XP`,
      ]
        .filter(Boolean)
        .join(" · ");
      const title = result.has_title ? titleLabel(achievement.key) : null;
      toast.success(
        title
          ? t("업적 달성! {0} 받았어요. 칭호 '{1}'도 생겼어요 — 내 프로필에서 달 수 있어요.", { 0: reward, 1: title })
          : t("업적 달성! {0} 받았어요.", { 0: reward }),
      );
      void refreshProfile();
      // 받은 XP로 새로 달성된 업적(랭크 · 티어 등)이 보이게 목록을 조용히 다시 불러온다
      setAttempt((value) => value + 1);
    } catch (error) {
      toast.error(toUserMessage(error, t("보상을 받지 못했어요.")));
    } finally {
      setClaiming(null);
    }
  }

  async function handleClaimAll() {
    if (claiming) return;
    setClaiming("all");
    try {
      const result = await claimAllAchievements();
      setAchievements(
        (list) => list?.map((item) => (!item.claimed && item.progress >= item.target ? { ...item, claimed: true } : item)) ?? null,
      );
      const reward = [
        result.coin > 0 && t("{0}코인", { 0: formatNumber(result.coin) }),
        result.xp > 0 && `${formatNumber(result.xp)}XP`,
      ]
        .filter(Boolean)
        .join(" · ");
      const titles = result.titles.map((key) => titleLabel(key)).filter(Boolean);
      toast.success(
        titles.length > 0
          ? t("업적 {0}개 달성! {1} 받았어요. 새 칭호 {2}개 — 내 프로필에서 달 수 있어요.", { 0: result.count, 1: reward, 2: titles.length })
          : t("업적 {0}개 달성! {1} 받았어요.", { 0: result.count, 1: reward }),
      );
      void refreshProfile();
      // 받은 XP로 새로 달성된 업적(랭크 · 티어 등)이 보이게 목록을 조용히 다시 불러온다
      setAttempt((value) => value + 1);
    } catch (error) {
      toast.error(toUserMessage(error, t("보상을 받지 못했어요.")));
    } finally {
      setClaiming(null);
    }
  }

  const doneCount = achievements?.filter((item) => item.claimed).length ?? 0;
  const readyCount = achievements?.filter((item) => !item.claimed && item.progress >= item.target).length ?? 0;
  const heading = (
    <>
      <PageBreadcrumb items={[{ label: BREADCRUMB_LABELS.achievements }]} />
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">{t("업적")}</h1>
        {achievements && (
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-ink-muted tabular-nums">
              {t("{0} / {1} 달성", { 0: formatNumber(doneCount), 1: formatNumber(achievements.length) })}
            </span>
            <Button size="sm" disabled={readyCount === 0 || claiming !== null} onClick={() => void handleClaimAll()}>
              <CheckCheck aria-hidden />
              {readyCount > 0 ? t("한번에 받기 ({0})", { 0: readyCount }) : t("한번에 받기")}
            </Button>
          </div>
        )}
      </div>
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
  if (achievements === null) {
    return (
      <div className="flex flex-col gap-6">
        {heading}
        <LoadingState />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-6">{heading}</div>
      {ACHIEVEMENT_CATEGORIES.map((category) => {
        const items = achievements
          .filter((item) => ACHIEVEMENTS[item.key]?.category === category.key)
          .sort((a, b) => achievementOrder.indexOf(a.key) - achievementOrder.indexOf(b.key));
        if (items.length === 0) return null;
        return (
          <section key={category.key} className="flex flex-col gap-3">
            <h2 className="text-base font-extrabold text-ink">
              {category.label}
              <span className="ml-2 text-sm font-semibold text-ink-muted tabular-nums">
                {items.filter((item) => item.claimed).length} / {items.length}
              </span>
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((achievement) => (
                <AchievementCard
                  key={achievement.key}
                  achievement={achievement}
                  busy={claiming !== null}
                  onClaim={() => void handleClaim(achievement)}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
