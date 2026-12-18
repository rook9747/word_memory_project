"use client";

import { FileSpreadsheet, Share2, Sparkles, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { t } from "@/lib/i18n";

type Way = {
  icon: LucideIcon;
  title: string;
  badge?: string;
  description: string;
  action: React.ReactNode;
};

/** 덱이 하나도 없을 때: 단어 덱을 구하는 세 가지 방법(받기 · AI · 파일/직접) */
export function DeckSourceGuide({ onCreateDeck }: { onCreateDeck: () => void }) {
  const ways: Way[] = [
    {
      icon: Share2,
      title: t("덱 공유에서 받기"),
      badge: t("가장 쉬워요"),
      description: t("다른 사람이 만든 덱을 골라 받으면 바로 공부할 수 있어요. 무료 덱도 많아요."),
      action: (
        <Link href="/share" className={buttonVariants({ variant: "outline", className: "w-full" })}>
          {t("덱 둘러보기")}
        </Link>
      ),
    },
    {
      icon: Sparkles,
      title: t("AI로 만들기"),
      badge: t("추천"),
      description: t("덱을 만들고 ChatGPT에 프롬프트를 붙여넣은 뒤, 받은 답을 그대로 붙여넣으면 끝이에요."),
      action: (
        <Button className="w-full" onClick={onCreateDeck}>
          {t("덱 만들고 시작")}
        </Button>
      ),
    },
    {
      icon: FileSpreadsheet,
      title: t("파일·직접 입력"),
      description: t("엑셀·구글 시트·Anki 파일을 올리거나 단어를 한 장씩 적어요."),
      action: (
        <Button variant="outline" className="w-full" onClick={onCreateDeck}>
          {t("덱 만들기")}
        </Button>
      ),
    },
  ];

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <div>
        <h2 className="text-lg font-extrabold text-ink">{t("단어 덱은 이렇게 구해요")}</h2>
        <p className="mt-1 text-sm text-ink-muted">{t("셋 중 편한 방법 하나만 고르면 돼요.")}</p>
      </div>
      <ol className="grid gap-3 sm:grid-cols-3">
        {ways.map((way) => (
          <li key={way.title} className="flex flex-col gap-3 rounded-xl border border-border bg-canvas p-4">
            <div className="flex items-center gap-2">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <way.icon className="size-5" aria-hidden />
              </span>
              <h3 className="text-base font-extrabold text-ink">{way.title}</h3>
              {way.badge && (
                <span className="ml-auto shrink-0 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">
                  {way.badge}
                </span>
              )}
            </div>
            <p className="flex-1 text-sm text-ink-muted">{way.description}</p>
            {way.action}
          </li>
        ))}
      </ol>
    </section>
  );
}
