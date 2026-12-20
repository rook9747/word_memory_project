"use client";

import { ContactShadows } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense, useMemo, type ReactNode } from "react";
import { useIsDark } from "@/hooks/use-theme";

// 높이 단위는 캐릭터 키(1). 받침대 윗면(바닥)을 원점 아래에 둔다:
// ContactShadows는 원점에 놓인 판을 그림자 카메라(바닥)로 찍어 흐리므로, 바닥이 원점보다 위면 그림자가 지워진다
const FLOOR_Y = -0.5;
// 고정 카메라: 원점(서 있는 캐릭터 가운데)을 보며 받침대부터 점프 꼭대기까지 정사각형 한 화면에 담는다
const CAMERA_POSITION: [number, number, number] = [0, 0.35, 3.8];
const CAMERA_FOV = 33;
// 받침대: 윗면이 y=0, 캐릭터가 속에서 튀어나올 만큼 높게
export const PEDESTAL = { top: 0.62, bottom: 0.66, height: 0.34 } as const;
const FALLBACK_PEDESTAL = "#ffffff";

/** 디자인 토큰 색(16진수)을 읽는다. 다른 형식이면 기본값 */
export function tokenColor(name: string, fallback: string) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value) ? value : fallback;
}

/**
 * 3D 무대: 투명 캔버스(배경은 감싼 요소의 CSS 색) · 빛 · 받침대 · 부드러운 그림자 · 고정 카메라. 정사각형 칸에 넣는다.
 * paused면 그리기를 멈추고 마지막 장면을 그대로 둔다(화면 밖 · 다른 창이 위에 열려 있을 때)
 */
export function CharacterStage({ children, paused = false }: { children: ReactNode; paused?: boolean }) {
  const dark = useIsDark();
  // 테마가 바뀌면 받침대 색을 다시 읽는다
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pedestalColor = useMemo(() => tokenColor("--pedestal", FALLBACK_PEDESTAL), [dark]);
  return (
    // 색이 텍스처 그대로 보이도록 톤 매핑을 끈다(flat). 카메라는 따로 돌리지 않으면 원점을 본다
    <Canvas flat dpr={[1, 2]} frameloop={paused ? "never" : "always"} camera={{ position: CAMERA_POSITION, fov: CAMERA_FOV }}>
      <hemisphereLight args={["#ffffff", "#c7cbe0", 2]} />
      <directionalLight position={[2, 4, 3]} intensity={1.5} />
      <group position-y={FLOOR_Y}>
        <mesh position-y={-PEDESTAL.height / 2}>
          <cylinderGeometry args={[PEDESTAL.top, PEDESTAL.bottom, PEDESTAL.height, 64]} />
          <meshStandardMaterial color={pedestalColor} roughness={0.85} />
        </mesh>
        {/* 받침대 윗면 바로 위: 이보다 아래(받침대)는 그림자에 찍히지 않는다 */}
        <ContactShadows position-y={0.002} scale={PEDESTAL.top * 2} far={1} blur={1.6} opacity={0.45} resolution={256} />
        <Suspense fallback={null}>{children}</Suspense>
      </group>
    </Canvas>
  );
}
