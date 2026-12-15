import { DeckShopView } from "@/components/shop/deck-shop-view";

// 로그인 확인(AuthGate) 전에는 화면을 그리지 않으므로 즉시 이동 검증에서 뺀다
export const instant = false;

export default function DeckSharePage() {
  return <DeckShopView />;
}
