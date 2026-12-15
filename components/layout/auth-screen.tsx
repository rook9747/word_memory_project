"use client";

import { MailCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { APP_NAME } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";

const MIN_PASSWORD = 6;

function callbackUrl() {
  return `${window.location.origin}/auth/callback`;
}

function GoogleButton() {
  const [busy, setBusy] = useState(false);

  async function handleClick() {
    setBusy(true);
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callbackUrl() },
    });
    if (error) {
      toast.error("구글 로그인을 시작하지 못했어요.");
      setBusy(false);
    }
  }

  return (
    <Button variant="outline" className="w-full" onClick={handleClick} disabled={busy}>
      {busy ? "구글로 이동 중…" : "Google로 계속하기"}
    </Button>
  );
}

function SignInForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (!error) return;
    if (/not confirmed/i.test(error.message)) toast.error("메일함에서 가입 확인 링크를 먼저 눌러 주세요.");
    else toast.error("이메일 또는 비밀번호가 맞지 않아요.");
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="signin-email">이메일</Label>
        <Input
          id="signin-email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-10 rounded-xl"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="signin-password">비밀번호</Label>
        <Input
          id="signin-password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="h-10 rounded-xl"
        />
      </div>
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? "로그인 중…" : "로그인"}
      </Button>
    </form>
  );
}

function SignUpForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [ageError, setAgeError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!ageConfirmed) {
      setAgeError(true);
      return;
    }
    setBusy(true);
    const { data, error } = await createClient().auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: callbackUrl(), data: { age_confirmed: true } },
    });
    setBusy(false);
    if (error) {
      toast.error(/password/i.test(error.message) ? `비밀번호는 ${MIN_PASSWORD}자 이상으로 정해 주세요.` : "가입하지 못했어요. 잠시 후 다시 시도해 주세요.");
      return;
    }
    // 이미 가입된 이메일이면 identities가 비어 있다
    if (data.user && data.user.identities?.length === 0) {
      toast.error("이미 가입된 이메일이에요. 로그인해 주세요.");
      return;
    }
    if (!data.session) setSentTo(email.trim());
  }

  if (sentTo) {
    return (
      <div className="flex flex-col items-center gap-3 py-4 text-center">
        <div className="flex size-12 items-center justify-center rounded-xl bg-success-soft text-success-ink">
          <MailCheck className="size-6" aria-hidden />
        </div>
        <p className="text-base font-extrabold text-ink">확인 메일을 보냈어요</p>
        <p className="text-sm text-ink-muted text-pretty">
          <strong className="text-ink">{sentTo}</strong> 메일함에서 링크를 눌러 가입을 마쳐 주세요. 링크는 이 브라우저에서
          열어 주세요.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="signup-email">이메일</Label>
        <Input
          id="signup-email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-10 rounded-xl"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="signup-password">비밀번호 ({MIN_PASSWORD}자 이상)</Label>
        <Input
          id="signup-password"
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="h-10 rounded-xl"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2.5">
          <Checkbox
            id="signup-age"
            checked={ageConfirmed}
            onCheckedChange={(checked) => {
              setAgeConfirmed(checked === true);
              setAgeError(false);
            }}
          />
          <Label htmlFor="signup-age" className="font-semibold">
            만 14세 이상입니다
          </Label>
        </div>
        <p className={ageError ? "text-xs font-semibold text-destructive" : "text-xs text-ink-muted"}>
          만 14세 미만은 가입할 수 없어요.
        </p>
      </div>
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? "가입 중…" : "가입하기"}
      </Button>
    </form>
  );
}

/** 비로그인 상태의 메인 화면: 이메일·구글 로그인 */
export function AuthScreen() {
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("auth_error")) {
      toast.error("로그인을 마치지 못했어요. 다시 로그인해 주세요.");
      window.history.replaceState(null, "", "/");
    }
  }, []);

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-6 sm:p-8">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <span className="flex size-12 items-center justify-center rounded-xl bg-primary text-2xl font-extrabold text-on-primary">
            {APP_NAME.charAt(0)}
          </span>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">{APP_NAME}</h1>
            <p className="mt-1 text-sm text-ink-muted">내 단어 덱을 잊기 직전에 다시 복습해요</p>
          </div>
        </div>
        <Tabs defaultValue="signin">
          <TabsList className="mb-4 w-full">
            <TabsTrigger value="signin">로그인</TabsTrigger>
            <TabsTrigger value="signup">회원가입</TabsTrigger>
          </TabsList>
          <TabsContent value="signin">
            <SignInForm />
          </TabsContent>
          <TabsContent value="signup">
            <SignUpForm />
          </TabsContent>
        </Tabs>
        <div className="my-5 flex items-center gap-3 text-xs text-ink-subtle">
          <span className="h-px flex-1 bg-border" />
          또는
          <span className="h-px flex-1 bg-border" />
        </div>
        <GoogleButton />
      </div>
    </main>
  );
}
