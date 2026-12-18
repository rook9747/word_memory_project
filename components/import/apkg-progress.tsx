"use client";

import { cn } from "cn";
import { Check, LoaderCircle } from "lucide-react";
import type { ApkgProgress, ApkgStage } from "@/lib/import/apkg/types";
import { t } from "@/lib/i18n";

const STAGES: { key: ApkgStage; label: string }[] = [
  { key: "unzip", label: t("압축 해제") },
  { key: "db", label: t("DB 읽기") },
  { key: "clean", label: t("정리") },
];

/** .apkg 읽는 중: 압축 해제 → DB 읽기 → 정리 */
export function ApkgProgressView({ progress, fileName }: { progress: ApkgProgress; fileName: string }) {
  const current = STAGES.findIndex((stage) => stage.key === progress.stage);
  const overall = Math.round(((current + Math.min(progress.ratio, 1)) / STAGES.length) * 100);

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5" role="status" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <p className="truncate text-sm font-bold text-ink">{t("{0} 읽는 중…", { 0: fileName })}</p>
        <span className="text-xs font-bold text-primary tabular-nums">{overall}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
        <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${overall}%` }} />
      </div>
      <ol className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold">
        {STAGES.map((stage, index) => (
          <li
            key={stage.key}
            className={cn(
              "flex items-center gap-1",
              index < current ? "text-success-ink" : index === current ? "text-primary" : "text-ink-subtle",
            )}
          >
            {index < current ? (
              <Check className="size-3.5" aria-hidden />
            ) : index === current ? (
              <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
            ) : null}
            {stage.label}
          </li>
        ))}
      </ol>
    </div>
  );
}
