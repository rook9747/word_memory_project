import { cn } from "cn";
import { AudioLines, Brain, FileQuestion, PenLine, Puzzle, Repeat2, type LucideIcon } from "lucide-react";
import Link from "next/link";

type Shortcut = { href: string; title: string; icon: LucideIcon; tone: string };

// 순서 · 색 · 아이콘은 덱 상세 화면의 학습 모드와, 주소는 사이드바와 맞춘다
const SHORTCUTS: Shortcut[] = [
  { href: "/study/review", title: "FSRS 간격 반복학습", icon: Brain, tone: "bg-primary-soft text-primary" },
  { href: "/study/flashcards", title: "플래시카드", icon: Repeat2, tone: "bg-success-soft text-success-ink" },
  { href: "/study/write", title: "쓰기 퀴즈", icon: PenLine, tone: "bg-coin-soft text-coin-ink" },
  { href: "/study/spell", title: "받아쓰기", icon: AudioLines, tone: "bg-xp-soft text-xp-ink" },
  { href: "/study/match", title: "Match", icon: Puzzle, tone: "bg-streak-soft text-streak" },
  { href: "/study/test", title: "Test", icon: FileQuestion, tone: "bg-error-soft text-error" },
];

/** 홈 '학습 모드 바로가기': 사이드바와 같은 학습 화면으로 간다 (덱 고르기가 먼저 나옴) */
export function StudyShortcuts() {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-extrabold text-ink">학습 모드 바로가기</h2>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
        {SHORTCUTS.map(({ href, title, icon: Icon, tone }) => (
          <Link
            key={href}
            href={href}
            className="group flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface p-5 transition-colors outline-none hover:border-primary focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className={cn("flex size-11 items-center justify-center rounded-xl", tone)}>
              <Icon className="size-[22px]" aria-hidden />
            </span>
            {/* 좁은 칸에서는 낱말 단위로 줄을 바꾸고, 한 줄 제목도 두 줄 제목과 같은 높이(아래)에 놓는다 */}
            <span className="text-base leading-snug font-bold break-keep text-ink group-hover:text-primary">{title}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
