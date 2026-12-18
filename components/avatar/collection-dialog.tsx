"use client";

import { ChevronLeft, ChevronRight, CircleCheck, Lock } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { BackgroundArt } from "@/components/avatar/background-art";
import { RarityBadge } from "@/components/avatar/character-thumb";
import { Character3D } from "@/components/character3d";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { parseAvatarConfig } from "@/lib/avatar";
import { DANCE_PREVIEW_CHARACTER, ITEM_SLOT_LABELS, type ItemSlot } from "@/lib/constants";
import { saveAvatar, toUserMessage } from "@/lib/data";
import type { Item } from "@/lib/types";
import { t } from "@/lib/i18n";

const TEXTS: Record<ItemSlot, { use: string; current: string; done: string; failed: string }> = {
  character: {
    use: t("대표로 쓰기"),
    current: t("대표 캐릭터"),
    done: t("대표 캐릭터로 정했어요."),
    failed: t("대표 캐릭터를 바꾸지 못했어요."),
  },
  background: {
    use: t("배경으로 쓰기"),
    current: t("지금 쓰는 배경"),
    done: t("배경을 바꿨어요."),
    failed: t("배경을 바꾸지 못했어요."),
  },
  dance: {
    use: t("춤으로 쓰기"),
    current: t("지금 추는 춤"),
    done: t("춤을 바꿨어요."),
    failed: t("춤을 바꾸지 못했어요."),
  },
};

/**
 * 도감에서 칸을 누르면 여는 창: 캐릭터는 3D, 배경은 그 배경 위에 대표 캐릭터 3D, 춤은 대표 캐릭터(없으면 미리 보기 캐릭터)가 춘다.
 * 가진 것은 바로 쓰고, 아직 없는 것도 미리 본다.
 * 아래 왼쪽 화살표로 지금 도감 목록(가진 것만 보기면 그 목록)의 이전 · 다음 칸으로 넘긴다
 */
export function CollectionDialog({
  item,
  owned,
  items,
  onNavigate,
  open,
  onOpenChange,
}: {
  item: Item;
  owned: boolean;
  items: Item[];
  onNavigate: (item: Item) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { profile, refreshProfile } = useAuth();
  const [saving, setSaving] = useState(false);
  const config = parseAvatarConfig(profile?.avatar_config);
  const text = TEXTS[item.slot];
  const isCurrent = config[item.slot] === item.asset_key;
  const index = items.findIndex((other) => other.id === item.id);
  const prev = index > 0 ? items[index - 1] : null;
  const next = index >= 0 && index < items.length - 1 ? items[index + 1] : null;
  const label = ITEM_SLOT_LABELS[item.slot];

  async function handleUse() {
    setSaving(true);
    try {
      await saveAvatar(
        item.slot === "background"
          ? { background: item.asset_key }
          : item.slot === "dance"
            ? { dance: item.asset_key }
            : { character: item.asset_key },
      );
      await refreshProfile();
      toast.success(text.done);
    } catch (error) {
      toast.error(toUserMessage(error, text.failed));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 pr-8 text-lg font-extrabold text-ink">
            {item.name}
            <RarityBadge rarity={item.rarity} />
          </DialogTitle>
        </DialogHeader>
        <div
          role="img"
          aria-label={item.name}
          className="relative aspect-square w-full overflow-hidden rounded-2xl bg-primary-soft"
        >
          {item.slot === "background" ? (
            <>
              <BackgroundArt assetKey={item.asset_key} className="absolute inset-0 size-full" />
              {config.character && (
                <div className="absolute inset-0">
                  <Character3D assetKey={config.character} />
                </div>
              )}
            </>
          ) : item.slot === "dance" ? (
            <Character3D assetKey={config.character ?? DANCE_PREVIEW_CHARACTER} dance={item.asset_key} />
          ) : (
            <Character3D assetKey={item.asset_key} />
          )}
        </div>
        {/* 휴대폰에서도 화살표와 버튼을 한 줄에 */}
        <DialogFooter className="flex-row items-center justify-between sm:justify-between">
          {index >= 0 && items.length > 1 && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon-sm"
                disabled={!prev || saving}
                onClick={() => prev && onNavigate(prev)}
                aria-label={t("이전 {0}", { 0: label })}
              >
                <ChevronLeft />
              </Button>
              <span className="text-sm font-semibold text-ink-muted tabular-nums">
                {index + 1} / {items.length}
              </span>
              <Button
                variant="outline"
                size="icon-sm"
                disabled={!next || saving}
                onClick={() => next && onNavigate(next)}
                aria-label={t("다음 {0}", { 0: label })}
              >
                <ChevronRight />
              </Button>
            </div>
          )}
          {owned ? (
            <Button className="ml-auto" disabled={isCurrent || saving} onClick={handleUse}>
              {isCurrent && <CircleCheck data-icon="inline-start" aria-hidden />}
              {isCurrent ? text.current : saving ? t("바꾸는 중…") : text.use}
            </Button>
          ) : (
            <Button className="ml-auto" disabled>
              <Lock data-icon="inline-start" aria-hidden />
              {t("아직 없어요")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
