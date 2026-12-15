"use client";

import { PageBreadcrumb } from "@/components/layout/page-breadcrumb";
import { DeckSwitcher } from "@/components/deck/deck-switcher";
import { BREADCRUMB_LABELS } from "@/lib/constants";
import { Layers, Pencil } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/page-state";
import { DeckFormDialog } from "@/components/deck/deck-form-dialog";
import { ImportPanel } from "@/components/import/import-panel";
import { Button, buttonVariants } from "@/components/ui/button";
import { useDeckData } from "@/hooks/use-deck-data";
import { formatNumber } from "@/lib/format";

export function DeckEditView() {
  const { id } = useParams<{ id: string }>();
  const { deck, cards, loading, error, notFound, reload } = useDeckData(id);
  const [editOpen, setEditOpen] = useState(false);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState onRetry={reload} />;
  if (notFound || !deck || !cards) {
    return (
      <EmptyState
        icon={Layers}
        title="덱을 찾을 수 없어요"
        description="삭제됐거나 내 덱이 아니에요."
        action={
          <Link href="/decks" className={buttonVariants({ variant: "secondary" })}>
            내 덱으로
          </Link>
        }
      />
    );
  }

  return (
    <>
      <PageBreadcrumb
        items={[
          { label: BREADCRUMB_LABELS.decks, href: "/decks" },
          { label: deck.title, href: `/decks/${deck.id}` },
          { label: BREADCRUMB_LABELS.addCards },
        ]}
        action={<DeckSwitcher currentId={deck.id} />}
      />
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">단어 추가·가져오기</h1>
            <p className="mt-1 text-sm text-ink-muted">지금 {formatNumber(cards.length)}장 · 이미 있는 단어는 건너뛰어요</p>
          </div>
          <Button variant="outline" onClick={() => setEditOpen(true)} data-icon="inline-start">
            <Pencil />덱 정보 수정
          </Button>
        </div>
      </div>

      <ImportPanel deck={deck} cards={cards} onImported={reload} />
      <DeckFormDialog open={editOpen} onOpenChange={setEditOpen} deck={deck} />
    </>
  );
}
