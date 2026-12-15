"use client";

import { isAuthError } from "@supabase/supabase-js";
import { Copy, ExternalLink } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { APP_NAME } from "@/lib/constants";
import { toUserMessage } from "@/lib/data";
import { detectInAppBrowser, externalBrowserUrl } from "@/lib/in-app-browser";

/** Supabase 설정이 빠져 실패했으면 무엇을 켜야 하는지 알려 준다 */
function loginErrorMessage(error: unknown): string {
  if (isAuthError(error)) {
    if (error.code === "manual_linking_disabled") {
      return "Supabase에서 'Allow manual linking'을 켜야 지금 계정에 구글을 연결할 수 있어요.";
    }
    if (/provider is not enabled/i.test(error.message)) return "Supabase에서 Google 로그인을 켜 주세요.";
  }
  return toUserMessage(error, "구글 로그인을 시작하지 못했어요.");
}

/** Google 'G' 로고 (lucide에 브랜드 아이콘이 없어 SVG로 그린다) */
function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden data-icon="inline-start">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

/** 헤더 '로그인'으로 여는 팝업. 로그인·회원가입 구분 없이 Google 로그인만 둔다 */
export function LoginDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { signInWithGoogle } = useAuth();
  const [busy, setBusy] = useState(false);
  // 창은 열린 뒤에만 그려지므로 브라우저에서만 계산된다
  const inApp = open && typeof navigator !== "undefined" ? detectInAppBrowser(navigator.userAgent) : null;
  const externalUrl = inApp ? externalBrowserUrl(window.location.href, inApp) : null;

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("링크를 복사했어요. Safari에 붙여넣어 열어 주세요.");
    } catch {
      toast.error("복사하지 못했어요. 주소창의 주소를 직접 복사해 주세요.");
    }
  }

  async function handleGoogle() {
    setBusy(true);
    try {
      // 성공하면 구글 화면으로 이동하므로 busy를 풀지 않는다
      await signInWithGoogle();
    } catch (err) {
      toast.error(loginErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-6 rounded-2xl p-6 sm:p-8">
        <DialogHeader className="items-center gap-3 text-center">
          <span
            className="flex size-12 items-center justify-center rounded-xl bg-primary text-2xl font-extrabold text-on-primary"
            aria-hidden
          >
            {APP_NAME.charAt(0)}
          </span>
          <DialogTitle className="text-xl font-extrabold tracking-tight text-ink">{APP_NAME} 로그인</DialogTitle>
        </DialogHeader>
        {inApp ? (
          // 구글이 앱 안의 브라우저 로그인을 막아서, 외부 브라우저로 넘긴다
          <div className="flex flex-col gap-3 text-center">
            <p className="text-sm text-ink-muted">
              카카오톡 · 인스타그램 같은 앱 안에서는 구글 로그인이 막혀 있어요.{" "}
              {externalUrl ? "외부 브라우저에서 로그인해 주세요." : "오른쪽 위 ··· 메뉴에서 '외부 브라우저로 열기'를 눌러 주세요."}
            </p>
            {externalUrl ? (
              <Button type="button" size="lg" className="w-full" onClick={() => window.location.assign(externalUrl)} data-icon="inline-start">
                <ExternalLink />
                외부 브라우저로 열기
              </Button>
            ) : (
              <Button type="button" variant="outline" size="lg" className="w-full" onClick={() => void handleCopyLink()} data-icon="inline-start">
                <Copy />
                링크 복사
              </Button>
            )}
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="w-full"
            disabled={busy}
            onClick={() => void handleGoogle()}
          >
            <GoogleLogo />
            {busy ? "구글로 이동 중…" : "Google로 계속하기"}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
