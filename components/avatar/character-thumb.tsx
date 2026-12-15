import { cn } from "cn";
import Image from "next/image";
import { previewUrl } from "@/lib/avatar";
import { ITEM_RARITY_LABELS, type ItemRarity } from "@/lib/constants";

/** 목록용 캐릭터 그림 (64px 미리보기라 3D를 띄우지 않는다) */
export function CharacterThumb({ assetKey, className }: { assetKey: string; className?: string }) {
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center overflow-hidden", className)}>
      <Image src={previewUrl(assetKey)} alt="" width={64} height={64} unoptimized className="size-full object-contain" />
    </span>
  );
}

const RARITY_TONES: Record<ItemRarity, string> = {
  common: "bg-surface-subtle text-ink-muted",
  rare: "bg-xp-soft text-xp-ink",
  epic: "bg-epic-soft text-epic-ink",
  legendary: "bg-coin-soft text-coin-ink",
};

export function RarityBadge({ rarity, className }: { rarity: ItemRarity; className?: string }) {
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", RARITY_TONES[rarity], className)}>
      {ITEM_RARITY_LABELS[rarity]}
    </span>
  );
}
