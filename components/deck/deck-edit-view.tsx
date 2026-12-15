"use client";

import { PageBreadcrumb } from "@/components/layout/page-breadcrumb";
import { DeckSwitcher } from "@/components/deck/deck-switcher";
import { BREADCRUMB_LABELS } from "@/lib/constants";
import { Download, Layers, Sparkles } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/page-state";
import { AiPromptDialog } from "@/components/import/ai-prompt-dialog";
import { ImportPanel } from "@/components/import/import-panel";
import { Button, buttonVariants } from "@/components/ui/button";
import { useDeckData } from "@/hooks/use-deck-data";
import { downloadXlsxTemplate } from "@/lib/import/files";

export function DeckEditView() {
  const { id } = useParams<{ id: string }>();
  const { deck, cards, loading, error, notFound, reload } = useDeckData(id);
  const [helpOpen, setHelpOpen] = useState(false);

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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">단어 추가·가져오기</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void downloadXlsxTemplate().catch(() => toast.error("템플릿을 만들지 못했어요."))}
            data-icon="inline-start"
          >
            <Download />
            템플릿 다운로드
          </Button>
          <Button variant="outline" size="sm" onClick={() => setHelpOpen(true)} data-icon="inline-start">
            <Sparkles />
            단어덱 만들기 프롬프트
          </Button>
        </div>
      </div>

      <ImportPanel deck={deck} cards={cards} onImported={reload} />
      <AiPromptDialog deck={deck} open={helpOpen} onOpenChange={setHelpOpen} />
    </>
  );
}
