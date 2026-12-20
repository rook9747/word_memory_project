import type { Metadata } from "next";
import { JetBrains_Mono, Noto_Sans_JP, Noto_Sans_KR, Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/contexts/AuthContext";
import { LibraryProvider } from "@/contexts/LibraryContext";
import { ACHIEVEMENT_TOASTER_ID, APP_NAME, DEFAULT_THEME, THEME_DARK_CLASS, THEME_STORAGE_KEY } from "@/lib/constants";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const notoKr = Noto_Sans_KR({
  variable: "--font-noto-kr",
  weight: ["400", "500", "600", "700", "800"],
  preload: false,
});

// 일본어 화면에서만 쓰여 그때만 내려받는다
const notoJp = Noto_Sans_JP({
  variable: "--font-noto-jp",
  weight: ["400", "500", "600", "700", "800"],
  preload: false,
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["500", "700"],
});

export const metadata: Metadata = {
  title: APP_NAME,
  description: "내 단어 덱을 간격 반복으로 복습하는 단어 암기 서비스",
};

// 첫 화면을 칠하기 전에 저장한 테마를 입혀 흰 화면이 번쩍이지 않게 한다 (규칙은 hooks/use-theme.ts와 같음)
const THEME_SCRIPT = `(function(){var t;try{t=localStorage.getItem("${THEME_STORAGE_KEY}")}catch(e){}if(t!=="light"&&t!=="dark")t="${DEFAULT_THEME}";if(t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("${THEME_DARK_CLASS}")})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // lang은 저장한 화면 언어에 맞춰 브라우저에서 바꾸고(lib/i18n), 다크 클래스는 아래 스크립트가 붙인다
    <html
      lang="ko"
      suppressHydrationWarning
      className={`${jakarta.variable} ${notoKr.variable} ${notoJp.variable} ${jetbrains.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-canvas text-ink">
        <AuthProvider>
          <LibraryProvider>{children}</LibraryProvider>
        </AuthProvider>
        <Toaster position="top-center" richColors={false} />
        <Toaster id={ACHIEVEMENT_TOASTER_ID} position="top-right" offset={{ top: 72, right: 16 }} mobileOffset={{ top: 68, right: 12 }} />
      </body>
    </html>
  );
}
