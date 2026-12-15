"use client";

import { useFrame } from "@react-three/fiber";
import { useRef, useState, type ReactNode } from "react";
import type { Group } from "three";
import { revealPose, revealSeconds, type RevealPhase, type RevealStyle } from "@/lib/reveal-timeline";

// 탭이 가려졌다 돌아오면 delta가 커지므로 한 프레임에 이만큼만 진행
const MAX_STEP = 0.1;

/**
 * 감싼 모델에 등장 연출 자세를 입힌다. 모델을 다 불러온 뒤 마운트되므로 그때부터 시간을 잰다.
 * delay초 동안은 숨겨 두고(상자가 열리는 동안), skip이면 처음부터, finish가 켜지면 그 프레임에 바로 Idle로 건너뛴다
 */
export function RevealAnimator({
  children,
  style,
  skip = false,
  finish = false,
  delay = 0,
  onPhase,
}: {
  children: ReactNode;
  style: RevealStyle;
  skip?: boolean;
  finish?: boolean;
  delay?: number;
  onPhase?: (phase: RevealPhase) => void;
}) {
  const total = revealSeconds(style);
  const start = skip ? total : -delay;
  const group = useRef<Group>(null);
  const elapsed = useRef(start);
  const phase = useRef<RevealPhase | null>(null);
  // 첫 프레임 전에도 출발 자세로 그린다 (값이 바뀌지 않아 다시 그려도 덮어쓰지 않는다)
  const [initial] = useState(() => {
    const pose = revealPose(Math.max(start, 0), style);
    return {
      visible: start >= 0,
      y: pose.y,
      rotY: pose.rotY,
      scale: [pose.scaleXZ, pose.scaleY, pose.scaleXZ] as [number, number, number],
    };
  });

  useFrame((_, delta) => {
    const node = group.current;
    if (!node) return;
    elapsed.current = finish ? Math.max(elapsed.current, total) : elapsed.current + Math.min(delta, MAX_STEP);
    node.visible = elapsed.current >= 0;
    if (elapsed.current < 0) return;
    const pose = revealPose(elapsed.current, style);
    node.position.y = pose.y;
    node.rotation.y = pose.rotY;
    node.scale.set(pose.scaleXZ, pose.scaleY, pose.scaleXZ);
    if (pose.phase !== phase.current) {
      phase.current = pose.phase;
      onPhase?.(pose.phase);
    }
  });

  return (
    <group ref={group} visible={initial.visible} position-y={initial.y} rotation-y={initial.rotY} scale={initial.scale}>
      {children}
    </group>
  );
}
