"use client";

import { cn } from "cn";
import {
  Award,
  AudioLines,
  Brain,
  FileQuestion,
  Folder,
  FolderPlus,
  Home,
  Layers,
  PenLine,
  Puzzle,
  Repeat2,
  Settings,
  Share2,
  ShieldCheck,
  Store,
  Trophy,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import { FolderFormDialog } from "@/components/deck/folder-form-dialog";
import { useAuth } from "@/contexts/AuthContext";
import { useLibrary } from "@/contexts/LibraryContext";
import { t } from "@/lib/i18n";

const itemBase = "flex items-center gap-3 rounded-xl px-3.5 text-sm transition-colors";

function NavItem({
  href,
  icon: Icon,
  label,
  active,
  count,
  badge,
  compact,
  iconClassName,
  onNavigate,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  active?: boolean;
  count?: number;
  /** 할 일 수 (0이면 숨김) — 받을 수 있는 업적 등 */
  badge?: number;
  compact?: boolean;
  iconClassName?: string;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        itemBase,
        compact ? "py-2" : "py-2.5",
        active
          ? "bg-primary-soft font-bold text-primary"
          : "font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink",
      )}
    >
      <Icon className={cn(compact ? "size-[18px]" : "size-5", iconClassName)} aria-hidden />
      <span className="truncate">{label}</span>
      {count !== undefined && (
        <span className="ml-auto rounded-full bg-surface-subtle px-2 py-0.5 text-xs font-bold text-ink-muted tabular-nums">
          {count}
        </span>
      )}
      {!!badge && (
        <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-streak px-1.5 text-[11px] font-bold text-white tabular-nums">
          {badge}
          <span className="sr-only">{t("개 받을 수 있음")}</span>
        </span>
      )}
    </Link>
  );
}

function SidebarContent({ pathname, onNavigate }: { pathname: string | null; onNavigate?: () => void }) {
  const { profile, isAdmin, claimableAchievements } = useAuth();
  const { folders, decks } = useLibrary();
  const [folderDialogOpen, setFolderDialogOpen] = useState(false);
  const retention = Math.round((profile?.desired_retention ?? 0.9) * 100);

  const isActive = (href: string) =>
    pathname !== null && (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

  return (
    <div className="flex h-full flex-col justify-between gap-6">
      <div className="flex flex-col gap-6">
        <nav className="flex flex-col gap-1" aria-label={t("주 메뉴")}>
          <NavItem href="/" icon={Home} label={t("홈")} active={isActive("/")} onNavigate={onNavigate} />
          <NavItem href="/shop" icon={Store} label={t("상점")} active={isActive("/shop")} onNavigate={onNavigate} />
          <NavItem href="/me" icon={UserRound} label={t("내 프로필")} active={isActive("/me")} onNavigate={onNavigate} />
          <NavItem
            href="/decks"
            icon={Layers}
            label={t("내 덱")}
            active={isActive("/decks")}
            count={decks.length}
            onNavigate={onNavigate}
          />
          <NavItem href="/share" icon={Share2} label={t("덱 공유")} active={isActive("/share")} onNavigate={onNavigate} />
          <NavItem
            href="/achievements"
            icon={Award}
            label={t("업적")}
            active={isActive("/achievements")}
            badge={claimableAchievements}
            onNavigate={onNavigate}
          />
          <NavItem href="/rank" icon={Trophy} label={t("XP 랭크")} active={isActive("/rank")} onNavigate={onNavigate} />
        </nav>

        <div className="border-t border-border pt-4">
          <p className="mb-2 px-3.5 text-xs font-bold tracking-wider text-ink-subtle uppercase">{t("학습 모드")}</p>
          <nav className="flex flex-col gap-1" aria-label={t("학습 모드")}>
            <NavItem
              href="/study/review"
              icon={Brain}
              label={t("FSRS 간격 반복학습")}
              compact
              iconClassName="text-primary"
              active={isActive("/study/review")}
              onNavigate={onNavigate}
            />
            <NavItem
              href="/study/flashcards"
              icon={Repeat2}
              label={t("플래시카드")}
              compact
              active={isActive("/study/flashcards")}
              onNavigate={onNavigate}
            />
            <NavItem
              href="/study/write"
              icon={PenLine}
              label={t("쓰기 퀴즈")}
              compact
              active={isActive("/study/write")}
              onNavigate={onNavigate}
            />
            <NavItem
              href="/study/spell"
              icon={AudioLines}
              label={t("받아쓰기")}
              compact
              active={isActive("/study/spell")}
              onNavigate={onNavigate}
            />
            <NavItem
              href="/study/match"
              icon={Puzzle}
              label="Match"
              compact
              active={isActive("/study/match")}
              onNavigate={onNavigate}
            />
            <NavItem
              href="/study/test"
              icon={FileQuestion}
              label="Test"
              compact
              active={isActive("/study/test")}
              onNavigate={onNavigate}
            />
          </nav>
        </div>

        <div className="border-t border-border pt-4">
          <p className="mb-2 px-3.5 text-xs font-bold tracking-wider text-ink-subtle uppercase">{t("폴더")}</p>
          <div className="flex flex-col gap-1">
            {folders.map((folder) => (
              <NavItem
                key={folder.id}
                href={`/decks?folder=${folder.id}`}
                icon={Folder}
                label={folder.name}
                compact
                onNavigate={onNavigate}
              />
            ))}
            <button
              type="button"
              onClick={() => setFolderDialogOpen(true)}
              className={cn(itemBase, "mt-1 py-2 font-semibold text-primary hover:bg-primary-soft")}
            >
              <FolderPlus className="size-[18px]" aria-hidden />
              <span>{t("새 폴더 만들기")}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        {isAdmin && (
          <NavItem href="/admin" icon={ShieldCheck} label={t("관리자")} active={isActive("/admin")} onNavigate={onNavigate} />
        )}
        <NavItem
          href="/settings"
          icon={Settings}
          label={t("학습 설정 (기억률 {0}%)", { 0: retention })}
          active={isActive("/settings")}
          onNavigate={onNavigate}
        />
      </div>
      <FolderFormDialog open={folderDialogOpen} onOpenChange={setFolderDialogOpen} />
    </div>
  );
}

function SidebarWithPath({ onNavigate }: { onNavigate?: () => void }) {
  return <SidebarContent pathname={usePathname()} onNavigate={onNavigate} />;
}

/** 현재 경로 강조를 위해 usePathname을 Suspense 안에서 읽는다 */
export function AppSidebar({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Suspense fallback={<SidebarContent pathname={null} onNavigate={onNavigate} />}>
      <SidebarWithPath onNavigate={onNavigate} />
    </Suspense>
  );
}
