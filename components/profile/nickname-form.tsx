"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { NICKNAME_MAX } from "@/lib/constants";
import { toUserMessage, updateNickname } from "@/lib/data";
import { t } from "@/lib/i18n";

/** 닉네임 입력 · 저장(1~12자, 앞뒤 공백 뺌). 저장하면 프로필을 다시 읽는다. onCancel이 있으면 취소 버튼 · Esc */
export function NicknameForm({
  initial,
  submitLabel,
  successMessage,
  onDone,
  onCancel,
}: {
  initial: string;
  submitLabel: string;
  successMessage: string;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const { user, refreshProfile } = useAuth();
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const nickname = value.trim();

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!user || busy || !nickname) return;
    if (nickname === initial.trim()) {
      onDone?.();
      return;
    }
    setBusy(true);
    try {
      await updateNickname(user.id, nickname);
      await refreshProfile();
      toast.success(successMessage);
      onDone?.();
    } catch (error) {
      toast.error(toUserMessage(error, t("닉네임을 저장하지 못했어요.")));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Input
          aria-label={t("닉네임")}
          value={value}
          maxLength={NICKNAME_MAX}
          autoComplete="nickname"
          autoFocus
          placeholder={t("1~{0}자", { 0: NICKNAME_MAX })}
          // disabled면 저장에 실패한 뒤 입력 칸에서 포커스가 빠져 Esc · 바로 고치기가 안 된다
          readOnly={busy}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && onCancel) {
              event.preventDefault();
              onCancel();
            }
          }}
          className="h-10 min-w-0 flex-1 rounded-xl"
        />
        <span className="shrink-0 text-xs text-ink-subtle tabular-nums">
          {value.length} / {NICKNAME_MAX}
        </span>
      </div>
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>
            {t("취소")}
          </Button>
        )}
        <Button type="submit" disabled={busy || !nickname}>
          {busy ? t("저장 중…") : submitLabel}
        </Button>
      </div>
    </form>
  );
}
