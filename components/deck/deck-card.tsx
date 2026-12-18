"use client";

import { Ellipsis, FilePlus2, FolderInput, FolderPlus, GripVertical, Pencil, Store, Trash2 } from "lucide-react";
import Link from "next/link";
import { DeckStatusBadge } from "@/components/deck/deck-status-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLastChapter } from "@/hooks/use-last-chapter";
import type { DeckOverview } from "@/hooks/use-study-overview";
import { CHAPTER_LABEL } from "@/lib/constants";
import { deckLanguages, formatNumber } from "@/lib/format";
import type { Deck, Folder } from "@/lib/types";
import { t } from "@/lib/i18n";

const NO_FOLDER = "__none";

export function DeckCard({
  deck,
  overview,
  folderName,
  folders,
  onEdit,
  onMoveToFolder,
  onNewFolder,
  listed,
  onPublish,
  onDelete,
  reordering = false,
}: {
  deck: Deck;
  overview: DeckOverview | undefined;
  folderName: string | null;
  folders: Folder[];
  onEdit: () => void;
  onMoveToFolder: (folderId: string | null) => void;
  /** 새 폴더를 만들어 이 덱을 넣기 */
  onNewFolder: () => void;
  /** 덱 상점에 올려 둔 덱인지 */
  listed: boolean;
  /** 덱 상점에 올리기 · 판매 정보 열기 */
  onPublish: () => void;
  onDelete: () => void;
  /** 순서 바꾸기 중: 메뉴 대신 끌기 표시 */
  reordering?: boolean;
}) {
  const cardCount = overview?.cardCount ?? 0;
  const chapterCount = overview?.chapters.size ?? 0;
  const waiting = overview?.queue.total ?? 0;
  const lastChapter = useLastChapter(deck.id);
  // 기억한 챕터가 지금 덱에 있을 때만 보여 준다 (챕터를 다시 묶으면 사라질 수 있다)
  const shownChapter = lastChapter !== null && overview?.chapters.has(lastChapter) ? lastChapter : null;

  return (
    <article className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-primary">
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <DeckStatusBadge cardCount={cardCount} waiting={waiting} />
          <div className="flex items-center gap-1">
            <span className="text-xs font-medium text-ink-subtle">{deckLanguages(deck.lang_front, deck.lang_back)}</span>
            {reordering ? (
              <span className="flex size-8 items-center justify-center text-ink-subtle">
                <GripVertical className="size-4" aria-hidden />
              </span>
            ) : (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={<Button variant="ghost" size="icon-sm" aria-label={t("{0} 메뉴", { 0: deck.title })} className="text-ink-muted" />}
                >
                  <Ellipsis />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuItem onClick={onEdit}>
                    <Pencil />{t("덱 정보 수정")}
                  </DropdownMenuItem>
                  <DropdownMenuItem render={<Link href={`/decks/${deck.id}/edit`} />}>
                    <FilePlus2 />
                    {t("단어 추가·가져오기")}
                  </DropdownMenuItem>
                  <DropdownMenuSub>
                    {/* 마우스 올리기로 여는 방식은 마우스 클릭을 무시해서, 클릭·터치 모두 클릭으로 열리게 한다 */}
                    <DropdownMenuSubTrigger openOnHover={false}>
                      <FolderInput />
                      {t("폴더에 넣기")}
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent className="w-48">
                      <DropdownMenuRadioGroup
                        value={deck.folder_id ?? NO_FOLDER}
                        onValueChange={(value) => onMoveToFolder(value === NO_FOLDER ? null : String(value))}
                      >
                        <DropdownMenuRadioItem value={NO_FOLDER} closeOnClick>
                          {t("폴더 없음")}
                        </DropdownMenuRadioItem>
                        {folders.map((folder) => (
                          <DropdownMenuRadioItem key={folder.id} value={folder.id} closeOnClick>
                            <span className="truncate">{folder.name}</span>
                          </DropdownMenuRadioItem>
                        ))}
                      </DropdownMenuRadioGroup>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={onNewFolder}>
                        <FolderPlus />{t("새 폴더 만들기")}
                      </DropdownMenuItem>
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                  <DropdownMenuItem onClick={onPublish}>
                    <Store />
                    {listed ? t("내가 올린 덱 수정") : t("덱 공유에 올리기")}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onClick={onDelete}>
                    <Trash2 />{t("덱 삭제")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
        <h3 className="mt-1 text-base font-extrabold text-ink">
          <Link href={`/decks/${deck.id}`} className="hover:text-primary">
            {deck.title}
          </Link>
        </h3>
        <p className="text-xs text-ink-muted">
          {t("총 {0}단어", { 0: formatNumber(cardCount) })}
          {chapterCount > 0 && t(" · 챕터 {0}개", { 0: formatNumber(chapterCount) })}
          {folderName && ` · ${folderName}`}
        </p>
      </div>
      <div className="flex items-center justify-end gap-2">
        {shownChapter !== null && (
          <span className="mr-auto text-xs font-bold text-ink-muted">
            {t("마지막 챕터 · {0} {1}", { 0: CHAPTER_LABEL, 1: shownChapter })}
          </span>
        )}
        <Link href={`/decks/${deck.id}`} className="text-xs font-bold text-primary hover:underline">
          {t("학습하기 →")}
        </Link>
      </div>
    </article>
  );
}
