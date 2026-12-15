import type { Metadata } from "next";
import { JetBrains_Mono, Noto_Sans_KR, Plus_Jakarta_Sans } from "next/font/google";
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
    <html
      lang="ko"
      className={`${jakarta.variable} ${notoKr.variable} ${jetbrains.variable} h-full antialiased`}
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
