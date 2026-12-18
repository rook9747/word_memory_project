"use client";

import { BackgroundArt } from "@/components/avatar/background-art";
import { Character3D } from "@/components/character3d";
import { ProfileIcon } from "@/components/profile/profile-icon";
import { TierBadge } from "@/components/rank/tier-badge";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { TitleBadge } from "@/components/achievements/title-badge";
import { NICKNAME_FALLBACK } from "@/lib/constants";
import { formatNumber } from "@/lib/format";
import type { LeaderboardRow } from "@/lib/types";
import { t } from "@/lib/i18n";

/** 순위표 한 사람의 프로필: 위는 그 사람의 배경 + 3D 캐릭터(그 사람의 춤), 아래는 아이콘 · 닉네임 · 티어 · XP · 순위.
 *  순위표 데이터만 써서 따로 불러오지 않는다. 닫을 때 내용이 사라지지 않게 row는 닫힌 뒤에도 그대로 둔다 */
export function RankProfileDialog({
  row,
  open,
  onOpenChange,
}: {
  row: LeaderboardRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const nickname = row?.nickname || NICKNAME_FALLBACK;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {row && (
          <>
            {/* 위쪽 여백은 닫기 버튼 자리 */}
            <div className="relative mt-7 h-72 overflow-hidden rounded-xl border border-border sm:h-80">
              <BackgroundArt assetKey={row.background_key} className="absolute inset-0 size-full" />
              <div role="img" aria-label={t("{0}의 캐릭터", { 0: nickname })} className="absolute inset-0">
                {row.character_key ? (
                  <Character3D assetKey={row.character_key} dance={row.dance_key} />
                ) : (
                  <div className="flex size-full items-center justify-center">
                    <ProfileIcon icon={row.icon} className="size-32" />
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <ProfileIcon icon={row.icon} className="size-14" />
              <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
                <DialogTitle className="flex w-full min-w-0 items-center gap-1.5 text-lg font-extrabold text-ink">
                  <TitleBadge titleKey={row.title_key} />
                  <span className="truncate">{nickname}</span>
                  {row.is_me && (
                    <span className="shrink-0 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-on-primary">
                      {t("나")}
                    </span>
                  )}
                </DialogTitle>
                <div className="flex flex-wrap items-center gap-2">
                  <TierBadge xp={row.xp} />
                  <span className="text-sm font-bold text-ink-muted tabular-nums">{formatNumber(row.xp)} XP</span>
                </div>
              </div>
              <DialogDescription className="flex shrink-0 flex-col items-end text-xs font-semibold text-ink-muted tabular-nums">
                <span className="text-2xl font-extrabold text-primary">{t("{0}위", { 0: formatNumber(row.rank) })}</span>
                {t("전체 {0}명 중", { 0: formatNumber(row.total) })}
              </DialogDescription>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
