import { ChevronRight, House } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { t } from "@/lib/i18n";

export type Crumb = { label: string; href?: string };

/** 페이지 0행: 왼쪽 브레드크럼 알약(마지막 단계 = 현재 위치, 굵게) · 오른쪽 action · 아래 구분선 */
export function PageBreadcrumb({ items, action }: { items: readonly Crumb[]; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
      <nav aria-label={t("현재 위치")} className="min-w-0 max-w-full">
        <ol className="flex w-fit max-w-full items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 text-sm shadow-xs">
          <li className="flex shrink-0">
            <Link href="/" aria-label={t("홈")} className="flex rounded-sm text-ink-muted hover:text-ink">
              <House className="size-4" aria-hidden />
            </Link>
          </li>
          {items.map((item, index) => {
            const current = index === items.length - 1;
            return (
              <li key={`${index}-${item.label}`} className={current ? "flex min-w-0 items-center gap-2" : "flex shrink-0 items-center gap-2"}>
                <ChevronRight className="size-4 shrink-0 text-ink-subtle" aria-hidden />
                {current || !item.href ? (
                  <span aria-current={current ? "page" : undefined} className={current ? "truncate font-bold text-ink" : "font-medium text-ink-muted"}>
                    {item.label}
                  </span>
                ) : (
                  <Link href={item.href} className="rounded-sm font-medium whitespace-nowrap text-ink-muted hover:text-ink">
                    {item.label}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      {action}
    </div>
  );
}
