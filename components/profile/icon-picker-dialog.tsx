"use client";

import { cn } from "cn";
import { Check, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ProfileIcon } from "@/components/profile/profile-icon";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { PROFILE_ICONS, type ProfileIconKey } from "@/lib/constants";
import { toUserMessage, updateProfileIcon } from "@/lib/data";
import { t } from "@/lib/i18n";

/** 2D 프로필 아이콘 고르기. 누르면 바로 저장하고 닫힌다 */
export function IconPickerDialog({
  open,
  onOpenChange,
  current,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  current: ProfileIconKey;
}) {
  const { user, refreshProfile } = useAuth();
  const [saving, setSaving] = useState<ProfileIconKey | null>(null);

  async function pick(icon: ProfileIconKey) {
    if (!user || saving) return;
    if (icon === current) {
      onOpenChange(false);
      return;
    }
    setSaving(icon);
    try {
      await updateProfileIcon(user.id, icon);
      await refreshProfile();
      toast.success(t("아이콘을 바꿨어요."));
      onOpenChange(false);
    } catch (error) {
      toast.error(toUserMessage(error, t("아이콘을 바꾸지 못했어요.")));
    } finally {
      setSaving(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("프로필 아이콘 고르기")}</DialogTitle>
          <DialogDescription>{t("고른 아이콘이 내 프로필과 계정 버튼에 보여요.")}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-4 gap-3">
          {PROFILE_ICONS.map(({ key, label }) => {
            const selected = key === current;
            return (
              <button
                key={key}
                type="button"
                onClick={() => pick(key)}
                disabled={!!saving}
                aria-label={label}
                aria-pressed={selected}
                title={label}
                className={cn(
                  "relative aspect-square rounded-full outline-none transition-opacity hover:opacity-80 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:hover:opacity-100",
                  selected && "ring-3 ring-primary ring-offset-2 ring-offset-surface",
                )}
              >
                <ProfileIcon icon={key} className="size-full" />
                {saving === key && (
                  <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/35">
                    <Loader2 className="size-6 animate-spin text-white" aria-hidden />
                  </span>
                )}
                {selected && (
                  <span className="absolute -right-0.5 -bottom-0.5 flex size-6 items-center justify-center rounded-full border-2 border-surface bg-primary text-on-primary">
                    <Check className="size-3.5" aria-hidden />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
