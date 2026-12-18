"use client";

import { NicknameForm } from "@/components/profile/nickname-form";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { t } from "@/lib/i18n";

/** 구글 계정인데 닉네임이 비어 있으면(처음 가입) 정할 때까지 띄운다. 바깥 누르기 · Esc로 닫히지 않는다 */
export function NicknameDialog() {
  const { user, profile } = useAuth();
  const open = !!user && !user.is_anonymous && !!profile && !profile.nickname.trim();

  return (
    <Dialog open={open} disablePointerDismissal>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{t("닉네임을 정해 주세요")}</DialogTitle>
          <DialogDescription>
            {t("XP 랭크 순위표와 덱 공유에 보이는 이름이에요. 나중에 내 프로필에서 바꿀 수 있어요.")}
          </DialogDescription>
        </DialogHeader>
        <NicknameForm initial="" submitLabel={t("시작하기")} successMessage={t("닉네임을 정했어요.")} />
      </DialogContent>
    </Dialog>
  );
}
