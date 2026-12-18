"use client";

import { cn } from "cn";
import { Suspense, useState } from "react";
import { AchievementWatcher } from "@/components/achievements/achievement-watcher";
import { AppHeader } from "@/components/layout/app-header";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { AuthGate } from "@/components/layout/auth-gate";
import { NicknameDialog } from "@/components/profile/nickname-dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { t } from "@/lib/i18n";

const DESKTOP_QUERY = "(min-width: 1024px)";

/** 상단 헤더 + 왼쪽 사이드바(모바일은 서랍) + 본문 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  function handleMenuClick() {
    if (window.matchMedia(DESKTOP_QUERY).matches) setCollapsed((value) => !value);
    else setDrawerOpen(true);
  }

  return (
    <AuthGate>
      <div className="flex min-h-dvh flex-col">
        <AppHeader onMenuClick={handleMenuClick} />
        <div className="flex flex-1">
          {/* 접어도 지우지 않고 너비만 줄여 부드럽게 여닫는다(내용은 왼쪽으로 밀려 나감). 접힌 동안은 inert로 포커스에서 뺀다 */}
          <aside
            inert={collapsed}
            className={cn(
              "sticky top-16 hidden h-[calc(100dvh-4rem)] shrink-0 justify-end overflow-hidden bg-surface transition-[width] duration-300 ease-in-out motion-reduce:transition-none lg:flex",
              collapsed ? "w-0" : "w-60",
            )}
          >
            <div className="h-full w-60 shrink-0 overflow-y-auto border-r border-border px-3 py-5">
              <AppSidebar />
            </div>
          </aside>
          <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-1 flex-col gap-8 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {children}
          </main>
        </div>
      </div>
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="left" className="w-72 overflow-y-auto bg-surface px-3 pt-14 pb-5">
          <SheetHeader className="sr-only">
            <SheetTitle>{t("메뉴")}</SheetTitle>
          </SheetHeader>
          <AppSidebar onNavigate={() => setDrawerOpen(false)} />
        </SheetContent>
      </Sheet>
      <NicknameDialog />
      <Suspense fallback={null}>
        <AchievementWatcher />
      </Suspense>
    </AuthGate>
  );
}
