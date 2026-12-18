"use client";

import { ErrorState, LoadingState } from "@/components/common/page-state";
import { useAuth } from "@/contexts/AuthContext";
import { t } from "@/lib/i18n";

/** 세션(로그인 기능 전에는 익명 계정)과 프로필이 준비되면 children을 보여준다 */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, authError, profileError, retryAuth, refreshProfile } = useAuth();

  if (authError) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 items-center px-4">
        <ErrorState title={t("시작하지 못했어요")} description={t("잠시 후 다시 시도해 주세요.")} onRetry={retryAuth} />
      </main>
    );
  }
  if (loading || !user) {
    return (
      <main className="flex flex-1 items-center justify-center">
        <LoadingState />
      </main>
    );
  }
  if (!profile) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 items-center px-4">
        {profileError ? (
          <ErrorState title={t("프로필을 불러오지 못했어요")} onRetry={refreshProfile} />
        ) : (
          <LoadingState />
        )}
      </main>
    );
  }
  return <>{children}</>;
}
