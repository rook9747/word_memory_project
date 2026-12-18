import { CircleAlert, LoaderCircle, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

export function LoadingState({ label = t("불러오는 중…") }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-ink-muted" role="status">
      <LoaderCircle className="size-6 animate-spin text-primary" aria-hidden />
      {/* 서버는 늘 한국어로 그려서, 다른 언어일 때 첫 화면 글자가 달라도 경고하지 않게 */}
      <p className="text-sm font-medium" suppressHydrationWarning>
        {label}
      </p>
    </div>
  );
}

export function ErrorState({
  title = t("불러오지 못했어요"),
  description = t("인터넷 연결을 확인하고 다시 시도해 주세요."),
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-surface px-6 py-14 text-center">
      <div className="flex size-11 items-center justify-center rounded-xl bg-streak-soft text-streak">
        <CircleAlert className="size-5" aria-hidden />
      </div>
      <div>
        <p className="text-base font-extrabold text-ink">{title}</p>
        <p className="mt-1 text-sm text-ink-muted">{description}</p>
      </div>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          {t("다시 시도")}
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-border bg-surface px-6 py-14 text-center">
      <div className="flex size-12 items-center justify-center rounded-xl bg-primary-soft text-primary">
        <Icon className="size-6" aria-hidden />
      </div>
      <div className="max-w-sm">
        <p className="text-base font-extrabold text-ink">{title}</p>
        {description && <p className="mt-1 text-sm text-ink-muted text-pretty">{description}</p>}
      </div>
      {action}
    </div>
  );
}
