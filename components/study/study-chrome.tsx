"use client";

import { Volume2, X } from "lucide-react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { t } from "@/lib/i18n";

/** 학습 화면 상단: 닫기 · 제목 · 남은 수 */
export function StudyTopBar({
  title,
  closeHref,
  right,
  onClose,
}: {
  title: string;
  closeHref: string;
  right?: React.ReactNode;
  /** 있으면 바로 나가지 않고 이 함수를 부른다 (나가기 확인용) */
  onClose?: () => void;
}) {
  return (
    <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b border-border bg-surface px-2 sm:px-4">
      {onClose ? (
        <Button variant="ghost" size="icon" aria-label={t("학습 끝내기")} onClick={onClose}>
          <X className="size-5" />
        </Button>
      ) : (
        <Link href={closeHref} aria-label={t("학습 끝내기")} className={buttonVariants({ variant: "ghost", size: "icon" })}>
          <X className="size-5" />
        </Link>
      )}
      <h1 className="min-w-0 flex-1 truncate text-sm font-extrabold text-ink">{title}</h1>
      {right}
    </header>
  );
}

/** 지원하지 않는 브라우저에서는 그리지 않는다 */
export function TtsButton({ supported, onSpeak, label = t("발음 듣기") }: { supported: boolean; onSpeak: () => void; label?: string }) {
  if (!supported) return null;
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={(event) => {
        event.stopPropagation();
        onSpeak();
      }}
      aria-label={label}
      className="text-ink-muted"
    >
      <Volume2 className="size-5" />
    </Button>
  );
}

export function StudyMessage({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <div>
        <p className="text-xl font-extrabold text-ink">{title}</p>
        {description && <p className="mt-2 text-sm text-pretty text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap justify-center gap-2">{actions}</div>}
    </div>
  );
}

/** 입력 중이면 단축키를 무시한다 */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}
