"use client";

import { PageBreadcrumb } from "@/components/layout/page-breadcrumb";
import { DeckSwitcher } from "@/components/deck/deck-switcher";
import { BREADCRUMB_LABELS } from "@/lib/constants";
import { Download, Layers } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/page-state";
import { IMPORT_TABS, ImportPanel } from "@/components/import/import-panel";
import { Button, buttonVariants } from "@/components/ui/button";
import { useDeckData } from "@/hooks/use-deck-data";
import { downloadXlsxTemplate } from "@/lib/import/files";
import { t } from "@/lib/i18n";

export function DeckEditView() {
  const { id } = useParams<{ id: string }>();
  const { deck, cards, loading, error, notFound, reload } = useDeckData(id);
  // ?tab=ai 처럼 고른 탭으로 연다. 없으면 빈 덱은 'AI로 만들기', 카드가 있으면 '파일 올리기'
  const tabParam = useSearchParams().get("tab");

  if (loading) return <LoadingState />;
  if (error) return <ErrorState onRetry={reload} />;
  if (notFound || !deck || !cards) {
    return (
      <EmptyState
        icon={Layers}
        title={t("덱을 찾을 수 없어요")}
        description={t("삭제됐거나 내 덱이 아니에요.")}
        action={
          <Link href="/decks" className={buttonVariants({ variant: "secondary" })}>
            {t("내 덱으로")}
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
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">{t("단어 추가·가져오기")}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void downloadXlsxTemplate().catch(() => toast.error(t("템플릿을 만들지 못했어요.")))}
            data-icon="inline-start"
          >
            <Download />
            {t("템플릿 다운로드")}
          </Button>
        </div>
      </div>

      <ImportPanel
        deck={deck}
        cards={cards}
        initialTab={IMPORT_TABS.find((tab) => tab === tabParam) ?? (cards.length === 0 ? "ai" : "file")}
        onImported={reload}
      />
    </>
  );
}
