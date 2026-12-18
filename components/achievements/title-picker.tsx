"use client";

import { cn } from "cn";
import { Award, Check, Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { TitleBadge, titleLabel } from "@/components/achievements/title-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { ACHIEVEMENTS } from "@/lib/constants";
import { loadOwnedTitles, setTitle, toUserMessage } from "@/lib/data";
import { t } from "@/lib/i18n";

const titleOrder = Object.keys(ACHIEVEMENTS);

/** 내 프로필 닉네임 앞: 단 칭호(없으면 '칭호 달기'). 누르면 가진 칭호 중에서 고르는 창 */
export function TitlePicker() {
  const { profile, refreshProfile } = useAuth();
  const userId = profile?.id ?? null;
  const current = profile?.title_key ?? null;
  const [open, setOpen] = useState(false);
  const [owned, setOwned] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);

  // 창을 열 때마다 새로 불러온다 (업적에서 방금 받은 칭호도 보이게)
  useEffect(() => {
    if (!open || !userId) return;
    let active = true;
    loadOwnedTitles(userId).then(
      (keys) => active && setOwned([...keys].sort((a, b) => titleOrder.indexOf(a) - titleOrder.indexOf(b))),
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
  }, [open, userId]);

  function openPicker() {
    setOwned(null);
    setFailed(false);
    setOpen(true);
  }

  async function choose(key: string | null) {
    if (saving) return;
    if (key === current) {
      setOpen(false);
      return;
    }
    setSaving(key ?? "none");
    try {
      await setTitle(key);
      await refreshProfile();
      toast.success(key ? t("'{0}' 칭호를 달았어요.", { 0: titleLabel(key) }) : t("칭호를 뗐어요."));
      setOpen(false);
    } catch (error) {
      toast.error(toUserMessage(error, t("칭호를 바꾸지 못했어요.")));
    } finally {
      setSaving(null);
    }
  }

  if (!profile) return null;

  return (
    <>
      {current ? (
        <button
          type="button"
          onClick={openPicker}
          aria-label={t("칭호 {0}, 바꾸기", { 0: titleLabel(current) ?? "" })}
          title={t("칭호 바꾸기")}
          className="shrink-0 rounded-md outline-none transition-opacity hover:opacity-85 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <TitleBadge titleKey={current} />
        </button>
      ) : (
        <button
          type="button"
          onClick={openPicker}
          className="inline-flex h-5 shrink-0 items-center gap-1 rounded-[4px] border border-dashed border-ink-subtle px-2 text-[11px] font-bold text-ink-muted outline-none transition-colors hover:border-primary hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Award className="size-3" aria-hidden />
          {t("칭호 달기")}
        </button>
      )}
      <Dialog open={open} onOpenChange={(next) => !saving && setOpen(next)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("칭호 고르기")}</DialogTitle>
            <DialogDescription>{t("고른 칭호가 닉네임 앞에 보여요. 칭호는 업적을 달성하면 생겨요.")}</DialogDescription>
          </DialogHeader>
          {failed ? (
            <p className="py-6 text-center text-sm text-ink-muted">{t("칭호를 불러오지 못했어요. 잠시 후 다시 열어 주세요.")}</p>
          ) : owned === null ? (
            <div className="flex justify-center py-8">
              <Loader2 className="size-6 animate-spin text-ink-subtle" aria-label={t("불러오는 중")} />
            </div>
          ) : owned.length === 0 ? (
            <p className="py-6 text-center text-sm text-ink-muted">
              {t("아직 가진 칭호가 없어요.")}
              <Link href="/achievements" onClick={() => setOpen(false)} className="font-bold text-primary hover:underline">
                {t("업적 보기 →")}
              </Link>
            </p>
          ) : (
            <div className="grid max-h-[50vh] grid-cols-2 gap-2 overflow-y-auto p-1" role="group" aria-label={t("가진 칭호")}>
              {owned.map((key) => {
                const selected = key === current;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={!!saving}
                    aria-pressed={selected}
                    onClick={() => void choose(key)}
                    className={cn(
                      "relative flex h-12 items-center justify-center rounded-xl border bg-surface px-3 outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-wait",
                      selected ? "border-primary bg-primary-soft" : "border-border hover:bg-surface-subtle",
                    )}
                  >
                    <TitleBadge titleKey={key} />
                    {selected && (
                      <span className="absolute top-1 right-1 flex size-4 items-center justify-center rounded-full bg-primary text-on-primary">
                        <Check className="size-3" aria-hidden />
                      </span>
                    )}
                    {saving === key && (
                      <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/25">
                        <Loader2 className="size-5 animate-spin text-white" aria-hidden />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
          {current && (
            <div className="flex justify-end">
              <Button variant="ghost" size="sm" disabled={!!saving} onClick={() => void choose(null)}>
                {saving === "none" && <Loader2 className="animate-spin" aria-hidden />}
                {t("칭호 떼기")}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
