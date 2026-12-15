import { describe, expect, it } from "vitest";
import { detectInAppBrowser, externalBrowserUrl } from "@/lib/in-app-browser";

const UA = {
  kakaoIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.8.5",
  kakaoAndroid: "Mozilla/5.0 (Linux; Android 14; SM-S921N Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0 Mobile Safari/537.36 KAKAOTALK/10.8.5",
  instaIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 339.0.3.12.91",
  instaAndroid: "Mozilla/5.0 (Linux; Android 14; SM-S921N Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0 Mobile Safari/537.36 Instagram 339.0",
  chromeAndroid: "Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36",
  safariIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
};
const PAGE = "https://wordmemoryproject.vercel.app/decks?x=1";

describe("detectInAppBrowser", () => {
  it("일반 브라우저는 null", () => {
    expect(detectInAppBrowser(UA.chromeAndroid)).toBeNull();
    expect(detectInAppBrowser(UA.safariIos)).toBeNull();
  });
  it("카카오톡 · 인스타그램을 알아본다", () => {
    expect(detectInAppBrowser(UA.kakaoIos)).toEqual({ app: "kakao", os: "ios" });
    expect(detectInAppBrowser(UA.kakaoAndroid)).toEqual({ app: "kakao", os: "android" });
    expect(detectInAppBrowser(UA.instaIos)).toEqual({ app: "other", os: "ios" });
    expect(detectInAppBrowser(UA.instaAndroid)).toEqual({ app: "other", os: "android" });
  });
});

describe("externalBrowserUrl", () => {
  it("카카오톡은 기본 브라우저로", () => {
    expect(externalBrowserUrl(PAGE, { app: "kakao", os: "ios" })).toBe(
      `kakaotalk://web/openExternal?url=${encodeURIComponent(PAGE)}`,
    );
  });
  it("안드로이드는 크롬으로", () => {
    expect(externalBrowserUrl(PAGE, { app: "other", os: "android" })).toBe(
      "intent://wordmemoryproject.vercel.app/decks?x=1#Intent;scheme=https;package=com.android.chrome;end",
    );
  });
  it("아이폰의 다른 앱은 방법이 없다", () => {
    expect(externalBrowserUrl(PAGE, { app: "other", os: "ios" })).toBeNull();
  });
});
