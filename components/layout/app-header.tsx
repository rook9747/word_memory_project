"use client";

import type { User } from "@supabase/supabase-js";
import { cn } from "cn";
import { CircleDollarSign, LogIn, LogOut, Menu, Plus, Settings, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { DeckFormDialog } from "@/components/deck/deck-form-dialog";
import { HeaderSearch } from "@/components/layout/header-search";
import { LoginDialog } from "@/components/layout/login-dialog";
import { Logo } from "@/components/layout/logo";
import { ProfileIcon } from "@/components/profile/profile-icon";
import { TIER_STYLES } from "@/components/rank/tier-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/contexts/AuthContext";
import { HEADER_COMPACT_FROM } from "@/lib/constants";
import { formatCompact } from "@/lib/format";
import { tierOf } from "@/lib/rank";
import { INTL_LOCALE, t } from "@/lib/i18n";

const numberFormat = new Intl.NumberFormat(INTL_LOCALE);

/** 구글 계정의 이름. 게스트에 구글을 연결하면 user_metadata가 비어 있을 수 있어 identity 정보도 본다 */
function googleInfo(user: User, keys: string[]): string | undefined {
  const google = user.identities?.find((identity) => identity.provider === "google")?.identity_data;
  for (const source of [user.user_metadata, google]) {
    for (const key of keys) {
      const value = source?.[key];
      if (typeof value === "string" && value) return value;
    }
  }
  return undefined;
}

export function AppHeader({ onMenuClick }: { onMenuClick: () => void }) {
  const { user, profile, signOut } = useAuth();
  // 익명(게스트) 계정은 로그아웃하면 데이터를 되찾을 수 없어 메뉴에서 뺀다
  const isGuest = user?.is_anonymous ?? false;
  const googleUser = user && !user.is_anonymous ? user : null;
  const accountName = isGuest
    ? t("게스트")
    : (googleUser && googleInfo(googleUser, ["full_name", "name"])) || profile?.nickname || t("내 계정");
  const xp = profile?.xp ?? 0;
  const { tier } = tierOf(xp);
  const { icon: TierIcon, tone: tierTone } = TIER_STYLES[tier.key];
  const router = useRouter();
  const [deckDialogOpen, setDeckDialogOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  function handleSignOut() {
    setSigningOut(true);
    signOut().catch(() => {
      toast.error(t("로그아웃하지 못했어요."));
      setSigningOut(false);
    });
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-border bg-surface px-3 sm:gap-3 sm:px-6">
      <div className="flex min-w-0 items-center gap-1 sm:gap-4">
        <Button variant="ghost" size="icon" onClick={onMenuClick} aria-label={t("메뉴")} className="size-9 rounded-lg text-ink-muted sm:size-10">
          <Menu className="size-6" />
        </Button>
        <Logo />
      </div>

      <HeaderSearch />

      <div className="flex shrink-0 items-center gap-1 sm:gap-3">
        <div
          className="flex items-center gap-1.5 rounded-full bg-coin-soft px-2 py-1.5 text-xs font-bold text-coin-ink tabular-nums sm:px-3"
          title={t("코인")}
        >
          <CircleDollarSign className="size-4 text-coin" aria-hidden />
          {/* 휴대폰에서는 큰 수를 줄여 상단 바가 겹치지 않게 */}
          <span className="sm:hidden">{formatCompact(profile?.coins ?? 0, HEADER_COMPACT_FROM)}</span>
          <span className="hidden sm:inline">{numberFormat.format(profile?.coins ?? 0)}</span>
          <span className="sr-only">{t("코인")}</span>
        </div>
        {/* 앞의 동그라미가 내 티어. 누르면 XP 랭크 */}
        <Link
          href="/rank"
          className="flex items-center gap-1.5 rounded-full bg-xp-soft py-1 pr-2.5 pl-1 text-xs font-bold text-xp-ink tabular-nums transition-opacity hover:opacity-80 sm:pr-3"
          title={t("{0} 티어 · XP 랭크 보기", { 0: tier.label })}
        >
          <span className={cn("flex size-5 items-center justify-center rounded-full", tierTone)}>
            <TierIcon className="size-3" aria-hidden />
          </span>
          <span className="sm:hidden">{formatCompact(xp, HEADER_COMPACT_FROM)} XP</span>
          <span className="hidden sm:inline">{numberFormat.format(xp)} XP</span>
          <span className="sr-only">{t(", {0} 티어", { 0: tier.label })}</span>
        </Link>
        <Button onClick={() => setDeckDialogOpen(true)} className="hidden md:inline-flex" data-icon="inline-start">
          <Plus className="size-[18px]" />
          {t("덱 가져오기")}
        </Button>
        {isGuest && (
          <Button variant="ghost" onClick={() => setLoginOpen(true)} className="px-1.5 md:px-3">
            {t("로그인")}
          </Button>
        )}
        {/* 게스트와 같은 계정 메뉴. 버튼은 내 프로필 아이콘, 구글로 로그인하면 마우스를 올려도 열린다 */}
        <DropdownMenu>
          <DropdownMenuTrigger
            openOnHover={!!googleUser}
            render={
              <button
                type="button"
                className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-primary-soft text-primary"
                aria-label={t("내 계정")}
              />
            }
          >
            {profile ? (
              <ProfileIcon icon={profile.icon} className="size-full" />
            ) : (
              <UserRound className="size-5" aria-hidden />
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="truncate">{accountName}</DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={<Link href="/settings" />}>
              <Settings />
              {t("학습 설정")}
            </DropdownMenuItem>
            {isGuest && (
              <DropdownMenuItem onClick={() => setLoginOpen(true)}>
                <LogIn />
                {t("로그인")}
              </DropdownMenuItem>
            )}
            {googleUser && (
              <DropdownMenuItem disabled={signingOut} onClick={handleSignOut}>
                <LogOut />
                {signingOut ? t("로그아웃 중…") : t("로그아웃")}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <DeckFormDialog
        open={deckDialogOpen}
        onOpenChange={setDeckDialogOpen}
        onSaved={(deck) => deck && router.push(`/decks/${deck.id}/edit`)}
      />
      <LoginDialog open={loginOpen} onOpenChange={setLoginOpen} />
    </header>
  );
}
