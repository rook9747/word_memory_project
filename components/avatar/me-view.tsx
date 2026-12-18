"use client";

import { PageBreadcrumb } from "@/components/layout/page-breadcrumb";
import { cn } from "cn";
import { ArrowRight, Gift, Lock, Save, Undo2, UserRound } from "lucide-react";
import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { BackgroundArt } from "@/components/avatar/background-art";
import { CharacterThumb, RarityBadge } from "@/components/avatar/character-thumb";
import { DanceThumb } from "@/components/avatar/dance-thumb";
import { Character3D } from "@/components/character3d";
import { ErrorState, LoadingState } from "@/components/common/page-state";
import { Pager } from "@/components/common/pager";
import { ProfileCard } from "@/components/profile/profile-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useAvatarCatalog } from "@/hooks/use-avatar-catalog";
import { compareItems, itemsOfSlot, parseAvatarConfig } from "@/lib/avatar";
import {
  BREADCRUMB_LABELS,
  CLOSET_PAGE_SIZE,
  CLOSET_SLOTS,
  DEFAULT_BACKGROUND_NAME,
  DEFAULT_DANCE_NAME,
  ITEM_SLOT_LABELS,
  type ClosetSlot,
  type ItemRarity,
} from "@/lib/constants";
import { saveAvatar, toUserMessage, type AvatarCatalog } from "@/lib/data";
import { formatNumber } from "@/lib/format";
import type { AvatarConfigUpdate, Item, Profile } from "@/lib/types";
import { t } from "@/lib/i18n";

/** 아직 캐릭터가 없을 때 무대 가운데: 상점의 무료 첫 뽑기로 보낸다 */
function NoCharacter() {
  return (
    <div className="absolute inset-0 flex items-center justify-center p-5">
      <div className="flex w-full max-w-xs flex-col items-center gap-3 rounded-2xl border border-border bg-surface px-5 py-6 text-center">
        <div className="flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <UserRound className="size-5" aria-hidden />
        </div>
        <div>
          <h2 className="text-sm font-extrabold text-ink">{t("아직 캐릭터가 없어요")}</h2>
          <p className="mt-1 text-xs text-ink-muted text-pretty">{t("첫 뽑기는 무료예요. 나온 캐릭터가 대표 캐릭터가 돼요.")}</p>
        </div>
        <Link href="/shop" className={buttonVariants()}>
          <Gift data-icon="inline-start" aria-hidden />
          {t("상점에서 무료로 뽑기")}
        </Link>
      </div>
    </div>
  );
}

/** 고르기 칸 하나 (캐릭터 · 배경 · 춤 같은 모양) */
type Choice = {
  key: string;
  name: string;
  /** null이면 기본 배경 · 춤 없음: 등급 없이 '무료' */
  rarity: ItemRarity | null;
  has: boolean;
  selected: boolean;
  preview: ReactNode;
  onPick: () => void;
};

/** 고르기 칸: 그림 · 등급(왼쪽 위) · 이름 · 상태(무료 · 보유 · 선택됨 · 미보유). 없는 것은 흑백 + 자물쇠라 눌러도 반응이 없다 */
function ChoiceCard({ choice }: { choice: Choice }) {
  const { name, rarity, has, selected, preview, onPick } = choice;
  return (
    <button
      type="button"
      disabled={!has}
      aria-pressed={has ? selected : undefined}
      onClick={onPick}
      className={cn(
        "relative flex min-w-0 flex-col gap-2 rounded-2xl border p-2 text-left transition-colors sm:p-3",
        // 선택 테두리는 ring으로 두껍게 해서 칸 크기가 바뀌지 않게 한다
        selected ? "border-primary bg-primary-soft/50 ring-1 ring-primary" : "border-border bg-canvas",
        has && !selected && "hover:border-primary",
      )}
    >
      {rarity && <RarityBadge rarity={rarity} className="absolute top-3 left-3 z-10 sm:top-4 sm:left-4" />}
      {!has && (
        <span className="absolute top-3 right-3 z-10 flex size-6 items-center justify-center rounded-full border border-border bg-surface text-ink-subtle sm:top-4 sm:right-4">
          <Lock className="size-3.5" aria-hidden />
        </span>
      )}
      <div
        className={cn(
          "relative h-20 overflow-hidden rounded-xl border border-border sm:h-24",
          !has && "opacity-60 grayscale",
        )}
      >
        {preview}
      </div>
      {/* 상태 표시(배지 · 글자)마다 높이가 달라 칸 크기가 흔들리지 않게 줄 높이를 고정 */}
      <div className="flex h-5 items-center justify-between gap-1">
        <span className={cn("truncate text-xs", has ? "font-extrabold text-ink" : "font-bold text-ink-muted")}>
          {name}
        </span>
        {selected ? (
          <span className="shrink-0 text-[10px] font-bold text-primary">{t("선택됨")}</span>
        ) : has ? (
          <span className="shrink-0 rounded bg-success-soft px-1.5 py-0.5 text-[10px] font-bold text-success-ink">
            {rarity === null ? t("무료") : t("보유")}
          </span>
        ) : (
          <span className="shrink-0 text-[10px] font-bold text-ink-subtle">{t("미보유")}</span>
        )}
      </div>
    </button>
  );
}

// 마지막 쪽의 빈자리를 채우는 보이지 않는 칸 (칸 높이를 재는 용도)
const EMPTY_CHOICE: Choice = {
  key: "",
  name: "-",
  rarity: null,
  has: true,
  selected: false,
  preview: null,
  onPick: () => {},
};

function BackgroundPreview({ assetKey }: { assetKey: string | null }) {
  return (
    <>
      <BackgroundArt assetKey={assetKey} className="absolute inset-0 size-full" />
      {assetKey === null && (
        <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-primary">{t("기본")}</span>
      )}
    </>
  );
}

type Draft = { character?: string; background?: string | null; dance?: string | null };

/** 캐릭터 · 배경 · 춤을 골라 무대에서 미리 보고 저장 */
function ProfileEditor({ catalog, profile }: { catalog: AvatarCatalog; profile: Profile }) {
  const { refreshProfile } = useAuth();
  const id = useId();
  const [tab, setTab] = useState<ClosetSlot>("character");
  const [pages, setPages] = useState<Record<ClosetSlot, number>>({ character: 1, background: 1, dance: 1 });
  const [draft, setDraft] = useState<Draft>({});
  const [saving, setSaving] = useState(false);

  const owns = (item: Item) => catalog.owned.has(item.id);
  const characters = itemsOfSlot(catalog.items, "character").sort(compareItems);
  const backgrounds = itemsOfSlot(catalog.items, "background").sort(compareItems);
  const dances = itemsOfSlot(catalog.items, "dance").sort(compareItems);
  const ownedCharacters = characters.filter(owns).length;
  // 기본 배경 · 춤 없음도 가진 것 하나로 센다
  const counts: Record<ClosetSlot, string> = {
    character: `${formatNumber(ownedCharacters)}/${formatNumber(characters.length)}`,
    background: `${formatNumber(backgrounds.filter(owns).length + 1)}/${formatNumber(backgrounds.length + 1)}`,
    dance: `${formatNumber(dances.filter(owns).length + 1)}/${formatNumber(dances.length + 1)}`,
  };

  const saved = parseAvatarConfig(profile.avatar_config);
  // 저장된 값과 다른 칸만 보낸다
  const update: AvatarConfigUpdate = {};
  if (draft.character !== undefined && draft.character !== saved.character) update.character = draft.character;
  if (draft.background !== undefined && draft.background !== saved.background) update.background = draft.background;
  if (draft.dance !== undefined && draft.dance !== saved.dance) update.dance = draft.dance;
  const changed = Object.keys(update).length > 0;
  const characterKey = draft.character ?? saved.character;
  const backgroundKey = draft.background !== undefined ? draft.background : saved.background;
  const danceKey = draft.dance !== undefined ? draft.dance : saved.dance;
  const character = characters.find((item) => item.asset_key === characterKey && owns(item));
  const background = backgrounds.find((item) => item.asset_key === backgroundKey && owns(item));
  const dance = dances.find((item) => item.asset_key === danceKey && owns(item));

  // 가진 것을 앞에(sort는 안정 정렬이라 그 안은 등급 순서 그대로), 배경은 기본 배경이 맨 앞
  const ownedFirst = (items: Item[]) => [...items].sort((a, b) => Number(owns(b)) - Number(owns(a)));
  const choices: Record<ClosetSlot, Choice[]> = {
    character: ownedFirst(characters).map((item) => ({
      key: item.id,
      name: item.name,
      rarity: item.rarity,
      has: owns(item),
      selected: character?.id === item.id,
      preview: <CharacterThumb assetKey={item.asset_key} className="size-full bg-surface-subtle p-2" />,
      onPick: () => setDraft((prev) => ({ ...prev, character: item.asset_key })),
    })),
    background: [
      {
        key: "default",
        name: DEFAULT_BACKGROUND_NAME,
        rarity: null,
        has: true,
        selected: !background,
        preview: <BackgroundPreview assetKey={null} />,
        onPick: () => setDraft((prev) => ({ ...prev, background: null })),
      },
      ...ownedFirst(backgrounds).map((item) => ({
        key: item.id,
        name: item.name,
        rarity: item.rarity,
        has: owns(item),
        selected: background?.id === item.id,
        preview: <BackgroundPreview assetKey={item.asset_key} />,
        onPick: () => setDraft((prev) => ({ ...prev, background: item.asset_key })),
      })),
    ],
    dance: [
      {
        key: "none",
        name: DEFAULT_DANCE_NAME,
        rarity: null,
        has: true,
        selected: !dance,
        preview: <DanceThumb assetKey={null} className="size-full" />,
        onPick: () => setDraft((prev) => ({ ...prev, dance: null })),
      },
      ...ownedFirst(dances).map((item) => ({
        key: item.id,
        name: item.name,
        rarity: item.rarity,
        has: owns(item),
        selected: dance?.id === item.id,
        preview: <DanceThumb assetKey={item.asset_key} className="size-full" />,
        onPick: () => setDraft((prev) => ({ ...prev, dance: item.asset_key })),
      })),
    ],
  };
  const list = choices[tab];
  const pageCount = Math.max(1, Math.ceil(list.length / CLOSET_PAGE_SIZE));
  const page = Math.min(pages[tab], pageCount);
  const shown = list.slice((page - 1) * CLOSET_PAGE_SIZE, page * CLOSET_PAGE_SIZE);

  async function handleSave() {
    setSaving(true);
    try {
      await saveAvatar(update);
      await refreshProfile();
      setDraft({});
      toast.success(t("프로필을 저장했어요."));
    } catch (error) {
      toast.error(toUserMessage(error, t("프로필을 저장하지 못했어요.")));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-12">
      <section className="flex flex-col gap-5 rounded-2xl border border-border bg-surface p-5 sm:p-6 lg:sticky lg:top-24 lg:col-span-5">
        <div className="relative h-80 overflow-hidden rounded-2xl border border-border">
          <BackgroundArt assetKey={background?.asset_key ?? null} className="absolute inset-0 size-full" />
          {ownedCharacters === 0 ? (
            <NoCharacter />
          ) : (
            <div role="img" aria-label={character?.name ?? t("대표 캐릭터 없음")} className="absolute inset-0">
              {character ? (
                <Character3D assetKey={character.asset_key} dance={dance?.asset_key ?? null} />
              ) : (
                <div className="flex size-full items-center justify-center text-primary">
                  <UserRound className="size-1/3" aria-hidden />
                </div>
              )}
            </div>
          )}
          <span className="absolute top-3.5 left-3.5 z-10 rounded-full border border-border bg-surface px-3 py-1 text-xs font-bold text-ink">
            {t("배경: {0}", { 0: background?.name ?? DEFAULT_BACKGROUND_NAME })}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <Button
            variant="outline"
            size="lg"
            className="text-ink-muted"
            onClick={() => setDraft({})}
            disabled={!changed || saving}
          >
            <Undo2 data-icon="inline-start" aria-hidden />
            {t("되돌리기")}
          </Button>
          <Button size="lg" className="font-extrabold" onClick={handleSave} disabled={!changed || saving}>
            <Save data-icon="inline-start" aria-hidden />
            {saving ? t("저장 중…") : t("저장")}
          </Button>
        </div>
      </section>
      <section className="flex flex-col gap-5 rounded-2xl border border-border bg-surface p-5 sm:p-6 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div role="tablist" aria-label={t("꾸미기 분류")} className="flex items-center gap-2">
            {CLOSET_SLOTS.map((slot) => (
              <button
                key={slot}
                type="button"
                role="tab"
                id={`${id}-tab-${slot}`}
                aria-selected={tab === slot}
                aria-controls={`${id}-panel`}
                onClick={() => setTab(slot)}
                className={cn(
                  // 고른 탭도 글자 굵기는 같게: 굵기가 바뀌면 알약 너비가 달라져 옆 탭이 움직인다
                  "rounded-full px-4 py-2 text-xs font-bold tabular-nums transition-colors",
                  tab === slot ? "bg-primary text-on-primary" : "bg-surface-subtle text-ink-muted hover:text-ink",
                )}
              >
                {ITEM_SLOT_LABELS[slot]} ({counts[slot]})
              </button>
            ))}
          </div>
          {/* 지금 보는 탭(분류)의 도감으로 연다 */}
          <Link
            href={tab === "character" ? "/me/collection" : `/me/collection?tab=${tab}`}
            className="flex items-center gap-0.5 text-xs font-bold text-primary hover:underline">
            {t("전체 도감 보기")}
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
        <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${tab}`}>
          {/* 탭 · 쪽마다 높이가 같아야 스크롤바가 생겼다 없어지며 화면이 옆으로 밀리지 않는다 */}
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            {shown.map((choice) => (
              <ChoiceCard key={choice.key} choice={choice} />
            ))}
            {Array.from({ length: CLOSET_PAGE_SIZE - shown.length }, (_, index) => (
              <div key={`empty-${index}`} aria-hidden className="invisible">
                <ChoiceCard choice={EMPTY_CHOICE} />
              </div>
            ))}
          </div>
          {/* 쪽이 하나뿐이면 넘김 줄은 없지만 그 자리(높이)는 남긴다 */}
          <div className="min-h-10">
            <Pager
              page={page}
              pageCount={pageCount}
              onPageChange={(next) => setPages((prev) => ({ ...prev, [tab]: next }))}
            />
          </div>
        </div>
      </section>
    </div>
  );
}

/** 내 프로필: 위 프로필 카드(닉네임 · 티어) · 옷장(왼쪽 무대 + 오른쪽 캐릭터 · 배경 · 춤 고르기) */
export function MeView() {
  const { profile } = useAuth();
  const { catalog, loading, error, reload } = useAvatarCatalog();
  if (!profile) return null;

  let content: React.ReactNode;
  if (loading) content = <LoadingState />;
  else if (error || !catalog) content = <ErrorState onRetry={() => void reload()} />;
  else content = <ProfileEditor key={profile.id} catalog={catalog} profile={profile} />;

  return (
    <>
      <PageBreadcrumb items={[{ label: BREADCRUMB_LABELS.me }]} />
      <h1 className="text-2xl font-extrabold tracking-tight text-ink">{t("내 프로필 · 옷장")}</h1>
      <ProfileCard profile={profile} />
      {content}
    </>
  );
}
