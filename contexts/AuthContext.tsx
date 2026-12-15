"use client";

import type { User } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { hasGuestData, loadProfile } from "@/lib/data";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";

type AuthContextValue = {
  user: User | null;
  profile: Profile | null;
  /** 세션 확인(또는 익명 로그인)이 끝나기 전 */
  loading: boolean;
  /** 익명 로그인 실패 */
  authError: boolean;
  profileError: boolean;
  retryAuth: () => void;
  refreshProfile: () => Promise<void>;
  /** 구글 로그인. 게스트면 지금 계정에 구글을 연결해 덱·기록을 그대로 이어 간다 (성공하면 구글 화면으로 이동) */
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/** 구글에서 돌아올 주소. /auth/callback이 세션을 만든 뒤 메인으로 보낸다 */
function googleOptions() {
  return { redirectTo: `${window.location.origin}/auth/callback` };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(false);
  const [profileError, setProfileError] = useState(false);
  const userIdRef = useRef<string | null>(null);
  // 개발 모드에서 effect가 두 번 돌아도 익명 계정을 한 번만 만들도록
  const anonymousRef = useRef<Promise<void> | null>(null);

  const fetchProfile = useCallback(async (userId: string) => {
    try {
      setProfileError(false);
      setProfile(await loadProfile(userId));
    } catch {
      setProfileError(true);
    }
  }, []);

  // 세션이 없으면 게스트(익명) 계정으로 바로 시작한다. 구글 로그인 때 이 계정에 구글을 연결한다
  const startAnonymous = useCallback(() => {
    if (anonymousRef.current) return;
    setAuthError(false);
    setLoading(true);
    anonymousRef.current = createClient()
      .auth.signInAnonymously()
      .then(({ error }) => {
        if (!error) return;
        anonymousRef.current = null;
        setAuthError(true);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    const supabase = createClient();
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      const changed = nextUser?.id !== userIdRef.current;
      userIdRef.current = nextUser?.id ?? null;
      setUser(nextUser);
      // 콜백 안에서 다른 Supabase 호출을 기다리면 교착될 수 있어 다음 틱으로 미룬다
      if (!nextUser) {
        setProfile(null);
        setTimeout(startAnonymous, 0);
        return;
      }
      if (!changed) return;
      setTimeout(() => {
        void fetchProfile(nextUser.id).finally(() => setLoading(false));
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [fetchProfile, startAnonymous]);

  // /auth/callback이 넘긴 로그인 오류(?auth_error=코드)를 처리하고 주소에서 지운다
  useEffect(() => {
    const url = new URL(window.location.href);
    const reason = url.searchParams.get("auth_error");
    if (!reason) return;
    url.searchParams.delete("auth_error");
    window.history.replaceState(null, "", url.pathname + url.search);
    // 이미 다른 계정에 연결된 구글이면(로그아웃 뒤 다시 로그인 등) 그 계정으로 로그인한다
    if (reason === "identity_already_exists") {
      void createClient()
        .auth.signInWithOAuth({ provider: "google", options: googleOptions() })
        .then(({ error }) => {
          if (error) toast.error("구글 로그인을 시작하지 못했어요.");
        });
      return;
    }
    // Toaster가 붙은 뒤에 띄우려고 다음 틱으로 미룬다
    setTimeout(() => toast.error("로그인을 마치지 못했어요. 다시 시도해 주세요."), 0);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (userIdRef.current) await fetchProfile(userIdRef.current);
  }, [fetchProfile]);

  const signInWithGoogle = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase.auth.getSession();
    const guest = data.session?.user.is_anonymous ? data.session.user : null;
    // 게스트로 쌓은 것이 있을 때만 지금 계정에 구글을 연결한다. 없으면 바로 로그인해서
    // 이미 가입한 구글 계정이 '연결 실패 → 다시 로그인'으로 계정 선택을 두 번 하지 않게 한다
    const link = guest ? await hasGuestData(guest.id).catch(() => true) : false;
    const { error } = link
      ? await supabase.auth.linkIdentity({ provider: "google", options: googleOptions() })
      : await supabase.auth.signInWithOAuth({ provider: "google", options: googleOptions() });
    if (error) throw error;
  }, []);

  const signOut = useCallback(async () => {
    await createClient().auth.signOut();
    window.location.assign("/");
  }, []);

  const value = useMemo(
    () => ({
      user,
      profile,
      loading,
      authError,
      profileError,
      retryAuth: startAnonymous,
      refreshProfile,
      signInWithGoogle,
      signOut,
    }),
    [user, profile, loading, authError, profileError, startAnonymous, refreshProfile, signInWithGoogle, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth는 AuthProvider 안에서만 쓸 수 있어요.");
  return context;
}
