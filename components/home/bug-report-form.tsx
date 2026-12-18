"use client";

import { Bug, Coins } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { BUG_REPORT_MAX, BUG_REPORT_REWARD } from "@/lib/constants";
import { submitBugReport, toUserMessage } from "@/lib/data";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";

/** 홈 푸터 오른쪽 작은 오류 제보 버튼 → 팝업 입력. 보내면 관리자 화면에 쌓이고 코인을 받는다 */
export function BugReportForm() {
  const { refreshProfile } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [content, setContent] = useState("");
  const [sending, setSending] = useState(false);
  const empty = content.trim().length === 0;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (sending || empty) return;
    setSending(true);
    try {
      const result = await submitBugReport(content.trim(), pathname ?? "/");
      setContent("");
      setOpen(false);
      toast.success(
        t("제보해 주셔서 고마워요! {0}코인을 받았어요.", { 0: formatNumber(result.reward) }),
      );
      void refreshProfile();
    } catch (error) {
      toast.error(toUserMessage(error, t("제보를 보내지 못했어요.")));
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button variant="outline" size="sm" className="rounded-full" />
          }
        >
          <Bug aria-hidden />
          {t("오류·피드백 제보")}
        </PopoverTrigger>
        <PopoverContent side="top" align="end" className="w-80 rounded-2xl p-4">
          <form
            onSubmit={(event) => void handleSubmit(event)}
            className="flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label
                htmlFor="bug-report"
                className="flex items-center gap-2 text-sm font-extrabold text-ink"
              >
                <Bug className="size-4 text-primary" aria-hidden />
                {t("오류·피드백 제보")}
              </Label>
              <span className="inline-flex items-center gap-1 rounded-full bg-coin-soft px-2.5 py-1 text-xs font-bold text-coin-ink">
                <Coins className="size-3.5" aria-hidden />
                {t("보낼 때마다 {0}코인", { 0: formatNumber(BUG_REPORT_REWARD) })}
              </span>
            </div>
            <Textarea
              id="bug-report"
              value={content}
              maxLength={BUG_REPORT_MAX}
              rows={4}
              onChange={(event) => setContent(event.target.value)}
              placeholder={t("어느 화면에서 무엇을 했을 때 어떤 문제가 생겼는지 알려 주세요.")}
              className="rounded-xl"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-ink-subtle tabular-nums">
                {formatNumber(content.length)} / {formatNumber(BUG_REPORT_MAX)}
              </span>
              <Button type="submit" disabled={sending || empty}>
                {sending ? t("보내는 중…") : t("보내기")}
              </Button>
            </div>
          </form>
        </PopoverContent>
      </Popover>
    </>
  );
}
