import { BugReportForm } from "@/components/home/bug-report-form";
import { FOOTER_OWNER } from "@/lib/constants";

/** 홈 맨 아래 푸터: 왼쪽 저작권 · 오른쪽 오류 제보 */
export function HomeFooter() {
  return (
    <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6 pb-2">
      <p className="text-xs text-ink-subtle">© 2026 {FOOTER_OWNER}. All rights reserved.</p>
      <BugReportForm />
    </footer>
  );
}
