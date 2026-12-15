"use client";

import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import { DoubleSide, type Group, type MeshBasicMaterial } from "three";
import { tokenColor } from "@/components/character3d/character-stage";
import { CHEST_COLORS, REVEAL_BY_RARITY, type BoxTier, type ItemRarity } from "@/lib/constants";
import { CHEST_CUES, CHEST_OPEN_SECONDS, chestPose, type ChestCue, type ChestPose } from "@/lib/reveal-timeline";

// 크기 단위는 캐릭터 키(1). 받침대 윗면(지름 1.24) 안에 들어간다
const BODY = { width: 0.78, height: 0.4, depth: 0.52 } as const;
const LID_RADIUS = BODY.depth / 2;
const BAND_HEIGHT = 0.06;
const LOCK = { width: 0.14, height: 0.16, depth: 0.04, y: BODY.height - 0.03 } as const;
// 틈 빛: 뚜껑이 닿는 몸통 윗모서리를 두르는 얇은 띠(띠 장식보다 조금 크게)
const SEAM = { height: 0.024, grow: 0.035 } as const;
const NO_GLOW = "#ffffff";
const REST: ChestPose = { y: 0, tilt: 0, lid: 0, scale: 1, squash: 1, crack: 0 };
// 탭이 가려졌다 돌아오면 delta가 커지므로 한 프레임에 이만큼만 진행
const MAX_STEP = 0.1;

/**
 * 뽑기 화면의 보물상자(상점 카드 그림과 같은 색): 결과를 기다리는 동안 통통 튀고, open이 켜지면 떨고 흔들리다 뛰어올라
 * 착지하며 열리고 사라진다. 그동안 뚜껑 틈 · 속에서 등급 색 빛이 샌다(일반은 흰색).
 * finish면 바로 사라지고, still(동작 줄이기)이면 기다리는 동안에도 움직이지 않는다. 무대 바닥 그룹 안에 둔다.
 * onCue: 열리는 동안 소리 낼 때(달그락 · 덜컹 · 펑)마다 알린다 (건너뛰면 알리지 않음)
 */
export function ChestModel({
  tier,
  rarity = "common",
  open,
  finish = false,
  still = false,
  onCue,
}: {
  tier: BoxTier;
  /** 결과가 오기 전에는 일반(흰 빛). 열기 전에 결과가 오므로 틈 빛은 늘 나온 등급의 색 */
  rarity?: ItemRarity;
  open: boolean;
  finish?: boolean;
  still?: boolean;
  onCue?: (cue: ChestCue) => void;
}) {
  const colors = CHEST_COLORS[tier];
  const token = REVEAL_BY_RARITY[rarity].glow;
  const light = useMemo(() => (token ? tokenColor(token, NO_GLOW) : NO_GLOW), [token]);
  const chest = useRef<Group>(null);
  const lid = useRef<Group>(null);
  const seam = useRef<MeshBasicMaterial>(null);
  const inner = useRef<MeshBasicMaterial>(null);
  const clock = useRef<{ wait: number; open: number | null }>({ wait: 0, open: null });
  const [initial] = useState(() => (still ? REST : chestPose(0, null)));

  useFrame((_, delta) => {
    if (!chest.current || !lid.current) return;
    const step = Math.min(delta, MAX_STEP);
    const time = clock.current;
    if (open) {
      const before = time.open ?? 0;
      time.open = finish || still ? CHEST_OPEN_SECONDS : Math.min(before + step, CHEST_OPEN_SECONDS);
      time.wait += step;
      if (onCue && !finish && !still) {
        for (const cue of CHEST_CUES) if (cue.at > before && cue.at <= time.open) onCue(cue);
      }
    } else {
      // 한 번 더 뽑으면 처음처럼 커지며 나타난다
      time.wait = time.open === null ? time.wait + step : 0;
      time.open = null;
    }
    const pose = still && time.open === null ? REST : chestPose(time.wait, time.open);
    chest.current.visible = pose.scale > 0.001;
    chest.current.position.y = pose.y;
    chest.current.rotation.z = pose.tilt;
    // 눌리면 옆으로 퍼진다 (부피가 같게)
    const size = Math.max(pose.scale, 0.001);
    const spread = size / Math.sqrt(pose.squash);
    chest.current.scale.set(spread, size * pose.squash, spread);
    lid.current.rotation.x = pose.lid;
    if (seam.current) seam.current.opacity = pose.crack;
    if (inner.current) inner.current.opacity = pose.crack;
  });

  return (
    <group ref={chest} position-y={initial.y} rotation-z={initial.tilt} scale={initial.scale}>
      <RoundedBox args={[BODY.width, BODY.height, BODY.depth]} radius={0.05} position-y={BODY.height / 2}>
        <meshStandardMaterial color={colors.body} roughness={0.7} />
      </RoundedBox>
      <mesh position-y={BODY.height - BAND_HEIGHT / 2}>
        <boxGeometry args={[BODY.width + 0.02, BAND_HEIGHT, BODY.depth + 0.02]} />
        <meshStandardMaterial color={colors.band} roughness={0.7} />
      </mesh>
      {/* 틈 빛: 윗모서리 띠 · 뚜껑 밑 몸통 윗면(뚜껑이 들썩이거나 열리면 보인다) */}
      <mesh position-y={BODY.height - SEAM.height / 2 + 0.004}>
        <boxGeometry args={[BODY.width + SEAM.grow, SEAM.height, BODY.depth + SEAM.grow]} />
        <meshBasicMaterial ref={seam} color={light} transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh position-y={BODY.height + 0.003} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[BODY.width - 0.06, BODY.depth - 0.06]} />
        <meshBasicMaterial ref={inner} color={light} transparent opacity={0} depthWrite={false} />
      </mesh>
      {/* 뚜껑: 반원기둥. 뒤쪽 윗모서리를 축으로 젖혀진다 */}
      <group ref={lid} position={[0, BODY.height, -BODY.depth / 2]}>
        <mesh rotation-z={Math.PI / 2} position-z={LID_RADIUS}>
          <cylinderGeometry args={[LID_RADIUS, LID_RADIUS, BODY.width, 32, 1, false, 0, Math.PI]} />
          <meshStandardMaterial color={colors.lid} roughness={0.7} side={DoubleSide} />
        </mesh>
      </group>
      <mesh position={[0, LOCK.y, BODY.depth / 2 + LOCK.depth / 2]}>
        <boxGeometry args={[LOCK.width, LOCK.height, LOCK.depth]} />
        <meshStandardMaterial color={colors.lock} roughness={0.5} />
      </mesh>
      {colors.gem && (
        <mesh position={[0, LOCK.y, BODY.depth / 2 + LOCK.depth + 0.01]} scale={[1, 1.3, 0.5]}>
          <octahedronGeometry args={[0.045]} />
          <meshStandardMaterial color={colors.gem} roughness={0.3} />
        </mesh>
      )}
    </group>
  );
}
