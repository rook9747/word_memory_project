"use client";

import { cn } from "cn";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { TitlePicker } from "@/components/achievements/title-picker";
import { IconPickerDialog } from "@/components/profile/icon-picker-dialog";
import { NicknameForm } from "@/components/profile/nickname-form";
import { ProfileIcon } from "@/components/profile/profile-icon";
import { TierBadge } from "@/components/rank/tier-badge";
import { Button } from "@/components/ui/button";
import { NICKNAME_FALLBACK } from "@/lib/constants";
import { formatNumber } from "@/lib/format";
import type { Profile } from "@/lib/types";
import { t } from "@/lib/i18n";

/** 내 프로필 위 카드: 2D 아이콘(누르면 고르기 창) · 닉네임(연필 버튼으로 바로 고치기) · 티어 배지 · XP */
export function ProfileCard({ profile }: { profile: Profile }) {
  const [editing, setEditing] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const nickname = profile.nickname.trim();

  return (
    <section
      aria-label={t("내 정보")}
      className="flex items-start gap-4 rounded-2xl border border-border bg-surface p-5 sm:gap-5 sm:p-6"
    >
      <button
        type="button"
        onClick={() => setPickerOpen(true)}
        aria-label={t("프로필 아이콘 바꾸기")}
        title={t("프로필 아이콘 바꾸기")}
        className="relative shrink-0 rounded-full outline-none transition-opacity hover:opacity-80 focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <ProfileIcon icon={profile.icon} className="size-16 sm:size-20" />
        <span className="absolute -right-1 -bottom-1 flex size-7 items-center justify-center rounded-full border border-border bg-surface text-ink-muted">
          <Pencil className="size-3.5" aria-hidden />
        </span>
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {editing ? (
          <div className="max-w-sm">
            <NicknameForm
              initial={profile.nickname}
              submitLabel={t("저장")}
              successMessage={t("닉네임을 바꿨어요.")}
              onDone={() => setEditing(false)}
              onCancel={() => setEditing(false)}
            />
          </div>
        ) : (
          <div className="flex min-w-0 items-center gap-1.5">
            <TitlePicker />
            <span className={cn("truncate text-xl font-extrabold", nickname ? "text-ink" : "text-ink-subtle")}>
              {nickname || NICKNAME_FALLBACK}
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={nickname ? t("닉네임 바꾸기") : t("닉네임 정하기")}
              title={nickname ? t("닉네임 바꾸기") : t("닉네임 정하기")}
              onClick={() => setEditing(true)}
              className="shrink-0 text-ink-muted"
            >
              <Pencil />
            </Button>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <TierBadge xp={profile.xp} large />
          <span className="text-sm font-bold text-ink-muted tabular-nums">{formatNumber(profile.xp)} XP</span>
        </div>
        {!nickname && !editing && (
          <p className="text-xs text-ink-muted">{t("닉네임을 정하면 XP 랭크 순위표와 덱 공유에 이름이 보여요.")}</p>
        )}
      </div>
      <IconPickerDialog open={pickerOpen} onOpenChange={setPickerOpen} current={profile.icon} />
    </section>
  );
}
