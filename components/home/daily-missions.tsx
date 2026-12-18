"use client";

import { cn } from "cn";
import { Check, Coins, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { DAILY_MISSIONS, type DailyMissionKey } from "@/lib/constants";
import { claimMission, loadDailyMissions, toUserMessage } from "@/lib/data";
import { formatNumber } from "@/lib/format";
import type { DailyMission } from "@/lib/types";
import { t } from "@/lib/i18n";

function missionLabel(mission: DailyMission): string {
  return DAILY_MISSIONS[mission.key as DailyMissionKey]?.label ?? mission.key;
}

/** 홈 '오늘의 미션': 매일 바뀌는 3개, 달성하면 보상 받기 */
export function DailyMissions() {
  const { refreshProfile } = useAuth();
  const [missions, setMissions] = useState<DailyMission[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [claiming, setClaiming] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadDailyMissions().then(
      (data) => active && setMissions(data),
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
  }, []);

  async function handleClaim(mission: DailyMission) {
    if (claiming) return;
    setClaiming(mission.key);
    try {
      const result = await claimMission(mission.key);
      setMissions((list) => list?.map((item) => (item.key === mission.key ? { ...item, claimed: true } : item)) ?? null);
      toast.success(t("미션 완료! {0}코인 · {1}XP를 받았어요.", { 0: formatNumber(result.coin), 1: formatNumber(result.xp) }));
      void refreshProfile();
    } catch (error) {
      toast.error(toUserMessage(error, t("보상을 받지 못했어요.")));
    } finally {
      setClaiming(null);
    }
  }

  // 미션을 못 읽으면 홈의 다른 칸은 그대로 두고 이 칸만 숨긴다
  if (failed || (missions !== null && missions.length === 0)) return null;
  const doneCount = missions?.filter((mission) => mission.claimed).length ?? 0;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold text-ink">{t("오늘의 미션")}</h2>
        {missions && (
          <span className="text-sm font-semibold text-ink-muted tabular-nums">
            {t("{0} / {1} 완료", { 0: doneCount, 1: missions.length })}
          </span>
        )}
      </div>
      <ul className="grid gap-3 md:grid-cols-3">
        {missions === null
          ? Array.from({ length: 3 }, (_, index) => (
              <li key={index} className="h-[133px] animate-pulse rounded-2xl border border-border bg-surface" />
            ))
          : missions.map((mission) => {
              const done = mission.progress >= mission.target;
              return (
                <li key={mission.key} className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5">
                  <p className="flex items-center gap-2 text-sm leading-snug font-bold break-keep text-ink">
                    <span className="size-1.5 shrink-0 rounded-full bg-ink" aria-hidden />
                    {missionLabel(mission)}
                  </p>
                  <div className="flex items-center gap-2">
                    <div
                      className="h-2 flex-1 overflow-hidden rounded-full bg-surface-subtle"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={mission.target}
                      aria-valuenow={mission.progress}
                      aria-label={t("{0} 진행도", { 0: missionLabel(mission) })}
                    >
                      <div
                        className={cn("h-full rounded-full", done ? "bg-success" : "bg-primary")}
                        style={{ width: `${(mission.progress / mission.target) * 100}%` }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-ink-muted tabular-nums">
                      {formatNumber(mission.progress)}/{formatNumber(mission.target)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <span className="inline-flex items-center gap-1 rounded-full bg-coin-soft px-2 py-0.5 text-coin-ink">
                        <Coins className="size-3.5" aria-hidden />
                        {formatNumber(mission.coin)}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-xp-soft px-2 py-0.5 text-xp-ink">
                        <Sparkles className="size-3.5" aria-hidden />
                        {formatNumber(mission.xp)} XP
                      </span>
                    </div>
                    {mission.claimed ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-success-ink">
                        <Check className="size-4" aria-hidden />
                        {t("완료")}
                      </span>
                    ) : (
                      <Button size="sm" disabled={!done || claiming !== null} onClick={() => void handleClaim(mission)}>
                        {claiming === mission.key ? t("받는 중…") : t("보상 받기")}
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
      </ul>
    </section>
  );
}
