import { AuthGate } from "@/components/layout/auth-gate";

/** 학습 화면은 사이드바 없이 전체 화면으로 쓴다 */
export default function StudyLayout({ children }: { children: React.ReactNode }) {
  return <AuthGate>{children}</AuthGate>;
}
