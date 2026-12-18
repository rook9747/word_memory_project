"use client";

import { PageBreadcrumb } from "@/components/layout/page-breadcrumb";
import { DeckSwitcher } from "@/components/deck/deck-switcher";
import { BREADCRUMB_LABELS } from "@/lib/constants";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { cn } from "cn";
import {
  ArrowUpDown,
  Check,
  Ellipsis,
  FolderOpen,
  FolderPlus,
  LoaderCircle,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/page-state";
import { DeckCard } from "@/components/deck/deck-card";
import { DeckFormDialog } from "@/components/deck/deck-form-dialog";
import { DeckPublishDialog } from "@/components/deck/deck-publish-dialog";
import { DeckSourceGuide } from "@/components/deck/deck-source-guide";
import { FolderFormDialog } from "@/components/deck/folder-form-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/contexts/AuthContext";
import { useLibrary } from "@/contexts/LibraryContext";
import { useStudyOverview } from "@/hooks/use-study-overview";
import { deleteDeck, deleteFolder, loadMyListings, reorderDecks, toUserMessage, updateDeck } from "@/lib/data";
import type { Deck, DeckListing, Folder } from "@/lib/types";
import { t } from "@/lib/i18n";

const NO_FOLDER = "none";

function FilterChip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors",
        active
          ? "border-primary bg-primary-soft text-primary"
          : "border-border bg-surface text-ink-muted hover:bg-surface-subtle hover:text-ink",
      )}
    >
      {children}
    </Link>
  );
}

// 키보드로 덱 순서를 바꿀 때 화면 읽기 프로그램이 읽어 주는 안내
const DND_INSTRUCTIONS = {
  draggable: t("스페이스바나 엔터로 덱을 들고, 방향키로 옮긴 뒤 다시 눌러 내려놓아요. Esc를 누르면 취소돼요."),
};

/** 순서 바꾸기 중인 덱 카드: 카드 전체를 끌어서 옮긴다 (안의 링크·메뉴는 막는다) */
function SortableDeck({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    attributes: { roleDescription: t("순서를 바꿀 수 있는 덱") },
  });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
      aria-label={t("{0} 덱", { 0: title })}
      className={cn(
        "cursor-grab rounded-2xl outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50",
        isDragging && "relative z-10 cursor-grabbing opacity-80",
      )}
    >
      <div inert className="grid h-full">
        {children}
      </div>
    </div>
  );
}

export function DecksView() {
  const router = useRouter();
  const folderParam = useSearchParams().get("folder");
  const { folders, decks, loading, error, reload, setDeckOrder } = useLibrary();
  const overview = useStudyOverview();
  const userId = useAuth().user?.id ?? null;

  // 내가 덱 상점에 올린 덱: deck_id → 판매 정보 (null = 아직 읽는 중)
  const [listings, setListings] = useState<ReadonlyMap<string, DeckListing> | null>(null);
  const [listingsError, setListingsError] = useState(false);
  // 다시 시도할 때마다 1씩 올려 판매 정보를 다시 읽는다
  const [listingsAttempt, setListingsAttempt] = useState(0);
  useEffect(() => {
    if (!userId) return;
    let active = true;
    loadMyListings(userId).then(
      (rows) => {
        if (active) setListings(new Map(rows.map((row) => [row.deck_id, row])));
      },
      () => {
        if (active) setListingsError(true);
      },
    );
    return () => {
      active = false;
    };
  }, [userId, listingsAttempt]);

  const [deckDialog, setDeckDialog] = useState<{ open: boolean; deck: Deck | null }>({ open: false, deck: null });
  const [publishDialog, setPublishDialog] = useState<{ open: boolean; deck: Deck | null }>({ open: false, deck: null });
  // forDeck: 덱 메뉴 '폴더에 넣기 → 새 폴더 만들기'에서 열었을 때, 만든 폴더에 넣을 덱
  const [folderDialog, setFolderDialog] = useState<{ open: boolean; folder: Folder | null; forDeck?: Deck }>({
    open: false,
    folder: null,
  });
  const [deckToDelete, setDeckToDelete] = useState<Deck | null>(null);
  const [folderToDelete, setFolderToDelete] = useState<Folder | null>(null);
  // 순서 바꾸기 중 끌어서 바꾼 전체 덱 순서 (null = 순서 바꾸기 중이 아님)
  const [orderIds, setOrderIds] = useState<string[] | null>(null);
  const [savingOrder, setSavingOrder] = useState(false);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    // 터치는 길게 눌러야 들려서, 화면을 쓸어 넘기는 스크롤과 겹치지 않는다
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  if (loading || overview.loading || (userId !== null && listings === null && !listingsError)) return <LoadingState />;
  if (error || overview.error || listingsError) {
    return (
      <ErrorState
        onRetry={() => {
          void reload();
          void overview.reload();
          if (listingsError) {
            setListingsError(false);
            setListingsAttempt((attempt) => attempt + 1);
          }
        }}
      />
    );
  }

  const activeFolder = folders.find((folder) => folder.id === folderParam) ?? null;
  const deckById = new Map(decks.map((deck) => [deck.id, deck]));
  // 순서 바꾸기 중에는 끌어서 바꾼 순서로 보여 준다
  const orderedDecks = orderIds ? orderIds.flatMap((id) => deckById.get(id) ?? []) : decks;
  const visibleDecks = orderedDecks.filter((deck) => {
    if (!folderParam) return true;
    if (folderParam === NO_FOLDER) return deck.folder_id === null;
    return deck.folder_id === folderParam;
  });
  const folderName = (id: string | null) => folders.find((folder) => folder.id === id)?.name ?? null;

  async function moveDeck(deck: Deck, folderId: string | null, name: string | null = folderName(folderId)) {
    if (deck.folder_id === folderId) return;
    try {
      await updateDeck(deck.id, { folder_id: folderId });
      await reload();
      toast.success(
        folderId ? t("'{0}' 덱을 '{1}' 폴더에 넣었어요.", { 0: deck.title, 1: name ?? t("새") }) : t("'{0}' 덱을 폴더에서 뺐어요.", { 0: deck.title }),
      );
    } catch (err) {
      toast.error(toUserMessage(err, t("폴더를 바꾸지 못했어요.")));
    }
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const visibleIds = visibleDecks.map((deck) => deck.id);
    const moved = arrayMove(visibleIds, visibleIds.indexOf(String(active.id)), visibleIds.indexOf(String(over.id)));
    // 폴더로 걸러 본 덱은 전체 순서에서 원래 차지하던 자리에 새 순서대로 다시 넣는다
    const visible = new Set(visibleIds);
    let next = 0;
    setOrderIds(orderedDecks.map((deck) => (visible.has(deck.id) ? moved[next++] : deck.id)));
  }

  async function finishReorder() {
    const nextIds = orderedDecks.map((deck) => deck.id);
    if (nextIds.every((id, index) => id === decks[index]?.id)) {
      setOrderIds(null);
      return;
    }
    setSavingOrder(true);
    try {
      await reorderDecks(nextIds);
      setDeckOrder(nextIds);
      setOrderIds(null);
      toast.success(t("덱 순서를 저장했어요."));
    } catch (err) {
      toast.error(toUserMessage(err, t("덱 순서를 저장하지 못했어요.")));
    } finally {
      setSavingOrder(false);
    }
  }

  const titleOf = (id: UniqueIdentifier) => deckById.get(String(id))?.title ?? t("덱");
  const placeOf = (id: UniqueIdentifier) => visibleDecks.findIndex((deck) => deck.id === String(id)) + 1;
  const announcements: Announcements = {
    onDragStart: ({ active }) => t("'{0}' 덱을 들었어요. 지금 {1}번째예요.", { 0: titleOf(active.id), 1: placeOf(active.id) }),
    onDragOver: ({ active, over }) =>
      over ? t("'{0}' 덱을 {1}번째 자리로 옮기는 중이에요.", { 0: titleOf(active.id), 1: placeOf(over.id) }) : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? t("'{0}' 덱을 {1}번째에 놓았어요.", { 0: titleOf(active.id), 1: placeOf(over.id) })
        : t("'{0}' 덱을 내려놓았어요.", { 0: titleOf(active.id) }),
    onDragCancel: ({ active }) => t("'{0}' 덱 옮기기를 취소했어요.", { 0: titleOf(active.id) }),
  };

  const renderDeckCard = (deck: Deck, reordering: boolean) => (
    <DeckCard
      key={deck.id}
      deck={deck}
      overview={overview.summary?.byDeck.get(deck.id)}
      folderName={folderName(deck.folder_id)}
      folders={folders}
      onEdit={() => setDeckDialog({ open: true, deck })}
      onMoveToFolder={(folderId) => void moveDeck(deck, folderId)}
      onNewFolder={() => setFolderDialog({ open: true, folder: null, forDeck: deck })}
      listed={listings?.has(deck.id) ?? false}
      onPublish={() => setPublishDialog({ open: true, deck })}
      onDelete={() => setDeckToDelete(deck)}
      reordering={reordering}
    />
  );

  return (
    <>
      <PageBreadcrumb items={[{ label: BREADCRUMB_LABELS.decks }]} action={<DeckSwitcher />} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">{t("내 단어 덱")}</h1>
        <div className="flex items-center gap-2">
          {orderIds ? (
            <Button onClick={() => void finishReorder()} disabled={savingOrder} data-icon="inline-start">
              {savingOrder ? <LoaderCircle className="animate-spin" /> : <Check />}
              {savingOrder ? t("저장 중…") : t("완료")}
            </Button>
          ) : (
            <>
              {decks.length > 1 && (
                <Button
                  variant="outline"
                  onClick={() => setOrderIds(decks.map((deck) => deck.id))}
                  data-icon="inline-start"
                >
                  <ArrowUpDown />
                  {t("순서 바꾸기")}
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => setFolderDialog({ open: true, folder: null })}
                data-icon="inline-start"
              >
                <FolderPlus />{t("새 폴더")}
              </Button>
              <Button onClick={() => setDeckDialog({ open: true, deck: null })} data-icon="inline-start">
                <Plus />{t("새 덱")}
              </Button>
            </>
          )}
        </div>
      </div>

      {decks.length === 0 ? (
        <DeckSourceGuide onCreateDeck={() => setDeckDialog({ open: true, deck: null })} />
      ) : (
        <section className="flex flex-col gap-4">
          <div className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1">
            <FilterChip href="/decks" active={!folderParam}>
              {t("전체")}
            </FilterChip>
            {folders.map((folder) => (
              <FilterChip key={folder.id} href={`/decks?folder=${folder.id}`} active={folderParam === folder.id}>
                {folder.name}
              </FilterChip>
            ))}
            <FilterChip href={`/decks?folder=${NO_FOLDER}`} active={folderParam === NO_FOLDER}>
              {t("폴더 없음")}
            </FilterChip>
          </div>

          {activeFolder && (
            <div className="flex items-center gap-2">
              <FolderOpen className="size-5 text-primary" aria-hidden />
              <h2 className="text-lg font-extrabold text-ink">{activeFolder.name}</h2>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={<Button variant="ghost" size="icon-sm" aria-label={t("폴더 메뉴")} className="text-ink-muted" />}
                >
                  <Ellipsis />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-40">
                  <DropdownMenuItem onClick={() => setFolderDialog({ open: true, folder: activeFolder })}>
                    <Pencil />
                    {t("이름 바꾸기")}
                  </DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" onClick={() => setFolderToDelete(activeFolder)}>
                    <Trash2 />
                    {t("폴더 삭제")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}

          {visibleDecks.length === 0 ? (
            <EmptyState
              icon={FolderOpen}
              title={t("이 폴더에 덱이 없어요")}
              description={t("덱 메뉴의 '폴더에 넣기'로 덱을 이 폴더에 넣을 수 있어요.")}
            />
          ) : orderIds ? (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
              accessibility={{ announcements, screenReaderInstructions: DND_INSTRUCTIONS }}
            >
              <SortableContext items={visibleDecks.map((deck) => deck.id)} strategy={rectSortingStrategy}>
                <div className="grid items-stretch gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {visibleDecks.map((deck) => (
                    <SortableDeck key={deck.id} id={deck.id} title={deck.title}>
                      {renderDeckCard(deck, true)}
                    </SortableDeck>
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          ) : (
            <div className="grid items-stretch gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {visibleDecks.map((deck) => renderDeckCard(deck, false))}
            </div>
          )}
        </section>
      )}

      <DeckFormDialog
        open={deckDialog.open}
        onOpenChange={(open) => setDeckDialog((state) => ({ ...state, open }))}
        deck={deckDialog.deck}
        defaultFolderId={activeFolder?.id ?? null}
        onSaved={(created) => created && router.push(`/decks/${created.id}/edit`)}
      />
      <DeckPublishDialog
        open={publishDialog.open}
        onOpenChange={(open) => setPublishDialog((state) => ({ ...state, open }))}
        deck={publishDialog.deck}
        cardCount={publishDialog.deck ? (overview.summary?.byDeck.get(publishDialog.deck.id)?.cardCount ?? 0) : 0}
        listing={publishDialog.deck ? (listings?.get(publishDialog.deck.id) ?? null) : null}
        onChanged={(deckId, listing) =>
          setListings((current) => {
            const next = new Map(current);
            if (listing) next.set(deckId, listing);
            else next.delete(deckId);
            return next;
          })
        }
      />
      <FolderFormDialog
        open={folderDialog.open}
        onOpenChange={(open) => setFolderDialog((state) => ({ ...state, open }))}
        folder={folderDialog.folder}
        onCreated={
          folderDialog.forDeck
            ? (created) => moveDeck(folderDialog.forDeck!, created.id, created.name)
            : undefined
        }
      />
      <ConfirmDialog
        open={deckToDelete !== null}
        onOpenChange={(open) => !open && setDeckToDelete(null)}
        title={t("덱을 삭제할까요?")}
        description={t("'{0}'의 카드와 학습 일정이 모두 지워지고 되돌릴 수 없어요. 복습 기록 수치(스트릭 등)는 남아요.", { 0: deckToDelete?.title ?? "" })}
        onConfirm={async () => {
          if (!deckToDelete) return;
          try {
            await deleteDeck(deckToDelete.id);
            await Promise.all([reload(), overview.reload()]);
            toast.success(t("덱을 삭제했어요."));
          } catch (err) {
            toast.error(toUserMessage(err, t("덱을 삭제하지 못했어요.")));
            throw err;
          }
        }}
      />
      <ConfirmDialog
        open={folderToDelete !== null}
        onOpenChange={(open) => !open && setFolderToDelete(null)}
        title={t("폴더를 삭제할까요?")}
        description={t("'{0}' 폴더만 지워지고, 안의 덱은 '폴더 없음'으로 옮겨져요.", { 0: folderToDelete?.name ?? "" })}
        onConfirm={async () => {
          if (!folderToDelete) return;
          try {
            await deleteFolder(folderToDelete.id);
            await reload();
            toast.success(t("폴더를 삭제했어요."));
            router.push("/decks");
          } catch (err) {
            toast.error(toUserMessage(err, t("폴더를 삭제하지 못했어요.")));
            throw err;
          }
        }}
      />
    </>
  );
}
