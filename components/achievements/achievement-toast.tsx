"use client";

import { Award, ChevronRight } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { TitleBadge } from "@/components/achievements/title-badge";
import { TitleEmblem } from "@/components/achievements/title-emblem";
import { ACHIEVEMENT_TOAST_MAX, ACHIEVEMENT_TOASTER_ID, ACHIEVEMENTS } from "@/lib/constants";
import type { Achievement } from "@/lib/types";
import { t } from "@/lib/i18n";

const DURATION = 6000;

function ToastCard({ id, title, body, emblemKey }: { id: string | number; title: string; body: React.ReactNode; emblemKey?: string }) {
  return (
    <div className="flex w-[300px] items-center gap-3 rounded-2xl border border-border bg-surface p-3 pr-2 shadow-lg">
      <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
        {emblemKey ? <TitleEmblem titleKey={emblemKey} className="size-9" /> : <Award className="size-6" aria-hidden />}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-xs font-extrabold text-primary">{title}</p>
        {body}
      </div>
      <Link
        href="/achievements"
        onClick={() => toast.dismiss(id)}
        className="flex shrink-0 items-center gap-0.5 rounded-lg px-2 py-1.5 text-xs font-bold text-ink-muted outline-none hover:bg-surface-subtle hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {t("받기")}
        <ChevronRight className="size-3.5" aria-hidden />
      </Link>
    </div>
  );
}

/** 새로 달성한 업적을 오른쪽 위에 알린다 (많으면 하나로 묶음) */
export function notifyAchievements(list: Achievement[]) {
  if (list.length === 0) return;
  const options = { toasterId: ACHIEVEMENT_TOASTER_ID, duration: DURATION };
  if (list.length > ACHIEVEMENT_TOAST_MAX) {
    toast.custom(
      (id) => (
        <ToastCard
          id={id}
          title={t("업적 달성!")}
          body={<p className="text-sm font-bold text-ink">{t("업적 {0}개를 달성했어요", { 0: list.length })}</p>}
        />
      ),
      options,
    );
    return;
  }
  for (const item of list) {
    const info = ACHIEVEMENTS[item.key];
    toast.custom(
      (id) => (
        <ToastCard
          id={id}
          title={t("업적 달성!")}
          emblemKey={item.has_title ? item.key : undefined}
          body={
            <>
              <p className="line-clamp-2 text-sm leading-snug font-bold break-keep text-ink">{info?.label ?? item.key}</p>
              {item.has_title && (
                <span className="flex items-center gap-1 text-[11px] text-ink-muted">
                  {t("칭호")}{" "}<TitleBadge titleKey={item.key} />
                </span>
              )}
            </>
          }
        />
      ),
      options,
    );
  }
}
