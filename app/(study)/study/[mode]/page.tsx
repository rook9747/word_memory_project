import { Suspense } from "react";
import { LoadingState } from "@/components/common/page-state";
import { StudyRouter } from "@/components/study/study-router";

// 로그인 확인(AuthGate) 전에는 화면을 그리지 않으므로 즉시 이동 검증에서 뺀다
export const instant = false;

export default function StudyPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <StudyRouter />
    </Suspense>
  );
}
