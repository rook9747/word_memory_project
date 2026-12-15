import { Suspense } from "react";
import { CollectionView } from "@/components/avatar/collection-view";

// 로그인 확인(AuthGate) 전에는 화면을 그리지 않으므로 즉시 이동 검증에서 뺀다
export const instant = false;

export default function MeCollectionPage() {
  return (
    // 도감은 주소의 탭(?tab=)을 읽으므로 브라우저에서 그린다
    <Suspense>
      <CollectionView from="me" />
    </Suspense>
  );
}
