"use client";

import { useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import { BackSide, CanvasTexture, type MeshBasicMaterial } from "three";
import { PEDESTAL, tokenColor } from "@/components/character3d/character-stage";

// 받침대 윗면에서 올라오는 빛기둥: 뒤쪽 안벽만 그려 앞에 선 캐릭터 색을 덮지 않는다
const BEAM = { bottom: PEDESTAL.top * 0.92, top: PEDESTAL.top * 1.1, height: 1.5, opacity: 0.5 } as const;
const DISC_OPACITY = 0.65;
const FADE_SECONDS = 0.35;
const FALLBACK_GLOW = "#f59e0b";

let textures: { beam: CanvasTexture; disc: CanvasTexture } | null = null;

/** 알파 맵(흰색일수록 진하게). 빛기둥은 아래에서 위로, 윗면 원은 가운데에서 가장자리로 옅어진다. 모든 무대가 함께 쓴다 */
function glowTextures() {
  if (textures) return textures;
  const beam = document.createElement("canvas");
  beam.width = 1;
  beam.height = 64;
  const beamContext = beam.getContext("2d");
  if (beamContext) {
    // 캔버스 위쪽이 기둥 위쪽
    const gradient = beamContext.createLinearGradient(0, 0, 0, 64);
    gradient.addColorStop(0, "#000000");
    gradient.addColorStop(0.6, "#404040");
    gradient.addColorStop(1, "#ffffff");
    beamContext.fillStyle = gradient;
    beamContext.fillRect(0, 0, 1, 64);
  }
  const disc = document.createElement("canvas");
  disc.width = 64;
  disc.height = 64;
  const discContext = disc.getContext("2d");
  if (discContext) {
    const gradient = discContext.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "#ffffff");
    gradient.addColorStop(0.7, "#808080");
    gradient.addColorStop(1, "#000000");
    discContext.fillStyle = gradient;
    discContext.fillRect(0, 0, 64, 64);
  }
  textures = { beam: new CanvasTexture(beam), disc: new CanvasTexture(disc) };
  return textures;
}

/**
 * 받침대 빛(희귀 · 전설 등장 연출): delay초 뒤(상자 뚜껑이 열릴 때) 옅게 시작해 FADE_SECONDS 동안 밝아진다.
 * finish면 바로 다 밝힌다. 무대 바닥 그룹 안에 둔다
 */
export function PedestalGlow({ token, delay = 0, finish = false }: { token: string; delay?: number; finish?: boolean }) {
  const [{ color, maps }] = useState(() => ({ color: tokenColor(token, FALLBACK_GLOW), maps: glowTextures() }));
  const beam = useRef<MeshBasicMaterial>(null);
  const disc = useRef<MeshBasicMaterial>(null);
  const elapsed = useRef(-delay);

  useFrame((_, delta) => {
    if (elapsed.current >= FADE_SECONDS) return;
    elapsed.current = finish ? FADE_SECONDS : Math.min(elapsed.current + delta, FADE_SECONDS);
    const p = Math.max(elapsed.current, 0) / FADE_SECONDS;
    if (beam.current) beam.current.opacity = BEAM.opacity * p;
    if (disc.current) disc.current.opacity = DISC_OPACITY * p;
  });

  // renderOrder -1: 그림자(ContactShadows)보다 먼저 그려 캐릭터 그림자가 빛 위에 남는다
  return (
    <>
      <mesh position-y={BEAM.height / 2} renderOrder={-1}>
        <cylinderGeometry args={[BEAM.top, BEAM.bottom, BEAM.height, 64, 1, true]} />
        <meshBasicMaterial
          ref={beam}
          color={color}
          alphaMap={maps.beam}
          transparent
          opacity={0}
          depthWrite={false}
          side={BackSide}
        />
      </mesh>
      <mesh position-y={0.001} rotation-x={-Math.PI / 2} renderOrder={-1}>
        <circleGeometry args={[PEDESTAL.top, 64]} />
        <meshBasicMaterial ref={disc} color={color} alphaMap={maps.disc} transparent opacity={0} depthWrite={false} />
      </mesh>
    </>
  );
}
