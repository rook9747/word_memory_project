import type { Metadata } from "next";
import { JetBrains_Mono, Noto_Sans_JP, Noto_Sans_KR, Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/contexts/AuthContext";
import { LibraryProvider } from "@/contexts/LibraryContext";
import { ACHIEVEMENT_TOASTER_ID, APP_NAME } from "@/lib/constants";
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // lang은 저장한 화면 언어에 맞춰 브라우저에서 바꾼다 (lib/i18n)
    <html
      lang="ko"
      suppressHydrationWarning
      className={`${jakarta.variable} ${notoKr.variable} ${notoJp.variable} ${jetbrains.variable} h-full antialiased`}
    >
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
