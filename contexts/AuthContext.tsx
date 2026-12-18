"use client";

import type { User } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { notifyAchievements } from "@/components/achievements/achievement-toast";
import { LOGIN_ACHIEVEMENTS_STORAGE_KEY } from "@/lib/constants";
import { checkIsAdmin, loadAchievements, loadProfile, updateSettings } from "@/lib/data";
import { createClient } from "@/lib/supabase/client";
import type { Achievement, Profile } from "@/lib/types";
import { changeLocale, getLocale, getSavedLocale, type Locale, t } from "@/lib/i18n";

/** 계정에 저장한 화면 언어가 이 기기와 다르면 그 언어로 새로 불러온다. 계정에 없으면 이 기기에서 고른 언어를 계정에 올린다 */
function syncLocale(userId: string, accountLocale: Locale | null) {
  if (accountLocale) {
    if (accountLocale !== getLocale()) changeLocale(accountLocale);
    return;
  }
  const saved = getSavedLocale();
  if (saved) void updateSettings(userId, { locale: saved }).catch(() => {});
}

type AuthContextValue = {
  user: User | null;
  profile: Profile | null;
  /** 세션 확인(또는 익명 로그인)이 끝나기 전 */
  loading: boolean;
  /** 익명 로그인 실패 */
  authError: boolean;
  profileError: boolean;
  /** 관리자 계정인지 (null = 확인 중) */
  isAdmin: boolean | null;
  /** 달성했지만 아직 안 받은 업적 수 (사이드바 '업적' 숫자) */
  claimableAchievements: number;
  /** 업적을 다시 세어 사이드바 숫자를 고치고, 새로 달성한 업적은 오른쪽 위에 알린다 */
  checkAchievements: () => void;
  retryAuth: () => void;
  refreshProfile: () => Promise<void>;
  /** 구글 로그인. 게스트면 지금 계정에 구글을 연결해 덱·기록을 그대로 이어 간다 (성공하면 구글 화면으로 이동) */
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/** 구글 로그인 직전의 '받을 수 있던 업적'을 남긴다 (로그인은 페이지를 새로 불러와서 알림 기준이 사라지므로) */
function saveLoginBaseline(userId: string | null, keys: Set<string> | null) {
  try {
    sessionStorage.setItem(LOGIN_ACHIEVEMENTS_STORAGE_KEY, JSON.stringify({ userId, keys: keys ? [...keys] : null }));
  } catch {}
}

/** 로그인에서 돌아온 첫 계산이면 알림 기준을 돌려준다. 같은 계정(게스트에 구글 연결)이면 떠나기 전 목록,
 * 다른 계정이면 지금 목록에서 '첫 로그인'만 뺀 것 → 그 계정에서 새로 생긴 '첫 로그인'만 알린다 */
function takeLoginBaseline(userId: string | null, ready: Achievement[]): Set<string> | null {
  let saved: { userId: string | null; keys: string[] | null } | null = null;
  try {
    const raw = sessionStorage.getItem(LOGIN_ACHIEVEMENTS_STORAGE_KEY);
    sessionStorage.removeItem(LOGIN_ACHIEVEMENTS_STORAGE_KEY);
    saved = raw ? JSON.parse(raw) : null;
  } catch {}
  if (!saved || !userId) return null;
  if (saved.userId === userId && saved.keys) return new Set(saved.keys);
  return new Set(ready.map((item) => item.key).filter((key) => key !== "first_login"));
}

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
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [claimableAchievements, setClaimableAchievements] = useState(0);
  const claimableSeqRef = useRef(0);
  // 지난번에 받을 수 있던 업적 (null = 아직 기준 없음 → 처음 셀 때는 알리지 않는다)
  const claimableKeysRef = useRef<Set<string> | null>(null);
  const userIdRef = useRef<string | null>(null);
  const localeSyncedRef = useRef<string | null>(null);
  // 개발 모드에서 effect가 두 번 돌아도 익명 계정을 한 번만 만들도록
  const anonymousRef = useRef<Promise<void> | null>(null);

  // 업적 계산은 무거워서 기다리지 않는다. 늦게 온 옛 결과는 버린다
  const checkAchievements = useCallback(() => {
    const seq = ++claimableSeqRef.current;
    loadAchievements().then(
      (list) => {
        if (seq !== claimableSeqRef.current) return;
        const ready = list.filter((item) => !item.claimed && item.progress >= item.target);
        setClaimableAchievements(ready.length);
        const before = claimableKeysRef.current ?? takeLoginBaseline(userIdRef.current, ready);
        claimableKeysRef.current = new Set(ready.map((item) => item.key));
        if (before) notifyAchievements(ready.filter((item) => !before.has(item.key)));
      },
      () => {},
    );
  }, []);

  const fetchProfile = useCallback(async (userId: string) => {
    checkAchievements();
    try {
      setProfileError(false);
      // 관리자 확인이 실패해도 프로필은 보이게 (관리자 메뉴만 숨김)
      const [nextProfile, admin] = await Promise.all([loadProfile(userId), checkIsAdmin().catch(() => false)]);
      setProfile(nextProfile);
      setIsAdmin(admin);
      // 언어 맞추기는 로그인한 계정마다 처음 한 번만 (학습 중 다른 기기에서 바꿔도 새로고침되지 않게)
      if (nextProfile && localeSyncedRef.current !== userId) {
        localeSyncedRef.current = userId;
        syncLocale(userId, nextProfile.locale);
      }
    } catch {
      setProfileError(true);
    }
  }, [checkAchievements]);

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
        setIsAdmin(false);
        claimableSeqRef.current += 1;
        claimableKeysRef.current = null;
        setClaimableAchievements(0);
        setTimeout(startAnonymous, 0);
        return;
      }
      if (!changed) return;
      claimableKeysRef.current = null;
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
    // Toaster가 붙은 뒤에 띄우려고 다음 틱으로 미룬다
    setTimeout(() => toast.error(t("로그인을 마치지 못했어요. 다시 시도해 주세요.")), 0);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (userIdRef.current) await fetchProfile(userIdRef.current);
  }, [fetchProfile]);

  const signInWithGoogle = useCallback(async () => {
    saveLoginBaseline(userIdRef.current, claimableKeysRef.current);
    // 게스트 계정에 구글을 연결하지 않고 늘 바로 로그인한다(사용자 결정) — 이미 가입한 구글이면
    // '연결 실패 → 다시 로그인'으로 구글 화면이 두 번 떠서. 게스트로 만든 기록은 이어지지 않는다
    const { error } = await createClient().auth.signInWithOAuth({ provider: "google", options: googleOptions() });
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
      isAdmin,
      claimableAchievements,
      checkAchievements,
      retryAuth: startAnonymous,
      refreshProfile,
      signInWithGoogle,
      signOut,
    }),
    [user, profile, loading, authError, profileError, isAdmin, claimableAchievements, checkAchievements, startAnonymous, refreshProfile, signInWithGoogle, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error(t("useAuth는 AuthProvider 안에서만 쓸 수 있어요."));
  return context;
}
