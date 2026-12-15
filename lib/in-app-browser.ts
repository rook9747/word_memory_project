/** 구글은 앱 안의 브라우저(카카오톡 · 인스타그램 등)에서 로그인을 막는다(403 disallowed_useragent) */
export type InAppBrowser = { app: "kakao" | "other"; os: "android" | "ios" | "other" };

// 카카오톡 · 인스타그램 · 페이스북 · 네이버 · 라인 · 에브리타임 · 다음 · 밴드, 그 밖의 안드로이드 웹뷰(; wv))
const IN_APP = /KAKAOTALK|Instagram|FBAN|FBAV|FB_IAB|NAVER\(inapp|Line\/|everytimeApp|DaumApps|BAND\/|; wv\)/i;

export function detectInAppBrowser(userAgent: string): InAppBrowser | null {
  if (!IN_APP.test(userAgent)) return null;
  const os = /Android/i.test(userAgent) ? "android" : /iPhone|iPad|iPod/i.test(userAgent) ? "ios" : "other";
  return { app: /KAKAOTALK/i.test(userAgent) ? "kakao" : "other", os };
}

/** 이 주소를 외부 브라우저로 여는 주소. 열 방법이 없으면(아이폰의 인스타 등) null */
export function externalBrowserUrl(url: string, browser: InAppBrowser): string | null {
  if (browser.app === "kakao") return `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;
  if (browser.os === "android") {
    const u = new URL(url);
    return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.replace(":", "")};package=com.android.chrome;end`;
  }
  return null;
}
