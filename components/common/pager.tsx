"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

export function Pager({
  page,
  pageCount,
  onPageChange,
}: {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
}) {
  if (pageCount <= 1) return null;
  return (
    <nav className="flex items-center justify-center gap-3 pt-2" aria-label={t("페이지")}>
      <Button
        variant="outline"
        size="icon-sm"
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        aria-label={t("이전 페이지")}
      >
        <ChevronLeft />
      </Button>
      <span className="text-sm font-semibold text-ink-muted tabular-nums">
        {page} / {pageCount}
      </span>
      <Button
        variant="outline"
        size="icon-sm"
        onClick={() => onPageChange(page + 1)}
        disabled={page >= pageCount}
        aria-label={t("다음 페이지")}
      >
        <ChevronRight />
      </Button>
    </nav>
  );
}
