import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** 구글 로그인(게스트 계정에 구글 연결 포함)의 code를 세션으로 바꾸고 메인으로 보낸다 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  let reason = searchParams.get("error_code") ?? "";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}/`);
    reason = error.code ?? "";
  }

  // 오류 종류만 넘긴다. 끝의 #은 Supabase가 붙인 오류 해시가 메인까지 따라가 게스트 세션을 지우지 않게 막는다
  const safeReason = /^[a-z_]{1,64}$/.test(reason) ? reason : "unknown";
  return NextResponse.redirect(`${origin}/?auth_error=${safeReason}#`);
}
