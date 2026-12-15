"use client";

import Image from "next/image";
import { Component, Suspense, useLayoutEffect, useState, type ReactNode } from "react";
import { CharacterModel, type CharacterMotion } from "@/components/character3d/character-model";
import { CharacterStage } from "@/components/character3d/character-stage";
import { ChestModel } from "@/components/character3d/chest-model";
import { PedestalGlow } from "@/components/character3d/pedestal-glow";
import { RevealAnimator } from "@/components/character3d/reveal-animator";
import { RevealEffects } from "@/components/character3d/reveal-effects";
import { previewUrl } from "@/lib/avatar";
import { REVEAL_BY_RARITY, type BoxTier, type ItemRarity } from "@/lib/constants";
import {
  CHEST_LID_OPENS_AT,
  CHEST_REVEAL_DELAY,
  revealSeconds,
  type ChestCue,
  type RevealPhase,
} from "@/lib/reveal-timeline";

export type Character3DProps = {
  /** null이면 받침대만 (뽑는 중) */
  assetKey: string | null;
  /** 모델이 나타날 때 등장 연출(Spawn → Jump → Bounce → Idle)을 보여 준다 */
  reveal?: boolean;
  /** 등장 연출의 등급별 차이: 점프 높이 · 회전 수 · 받침대 빛 */
  rarity?: ItemRarity;
  /** 바뀌면 같은 무대에서 등장 연출을 처음부터 다시 */
  revealKey?: string | number;
  /** 켜지면 남은 연출을 건너뛰고 바로 Idle (화면을 눌렀을 때) */
  finishReveal?: boolean;
  /** 뽑기 화면: 이 단계의 상자가 결과를 기다리다 열리고, 그 속에서 캐릭터가 튀어나온다 (reveal일 때만) */
  chest?: BoxTier | null;
  /** 결과는 나왔지만 튀어나올 캐릭터가 없을 때(대표 캐릭터 없이 배경을 뽑음): 상자만 열고 연출 단계는 그대로 알린다 */
  emptyReveal?: boolean;
  /** 대기 자리(등장 연출이 끝난 뒤 포함)에서 출 춤(items.asset_key). 동작 줄이기 설정이면 추지 않는다 */
  dance?: string | null;
  /** 춤이 없을 때 대기 대신 기쁨 동작을 되풀이한다(시상대). 동작 줄이기 설정이면 대기 */
  cheer?: boolean;
  /** 그리기를 멈추고 마지막 장면을 그대로 둔다(화면 밖 · 다른 창이 위에 열려 있을 때) */
  paused?: boolean;
  onRevealPhase?: (phase: RevealPhase) => void;
  /** 상자가 소리 낼 때(달그락 · 덜컹 · 펑)마다 알린다 (효과음) */
  onChestCue?: (cue: ChestCue) => void;
};

type BoundaryProps = { resetKey: string; fallback: ReactNode; onError: () => void; children: ReactNode };
type BoundaryState = { failed: boolean; resetKey: string };

/** 모델을 못 불러오거나 WebGL을 못 쓰면 64px 미리보기 그림으로 대신한다. 캐릭터가 바뀌면 다시 시도 */
class StageErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false, resetKey: this.props.resetKey };
  static getDerivedStateFromError(): Partial<BoundaryState> {
    return { failed: true };
  }
  static getDerivedStateFromProps(props: BoundaryProps, state: BoundaryState): Partial<BoundaryState> | null {
    return props.resetKey === state.resetKey ? null : { failed: false, resetKey: props.resetKey };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/**
 * 등장 연출 한 번: 공중 동작으로 튀어나와 착지하면 기쁨 동작(에픽 · 전설은 조명 아래 조금 더 머묾), 끝나면 모델이 알아서 대기 동작(춤이 있으면 그 춤).
 * delay · glowDelay초 늦게 캐릭터 · 받침대 빛과 빛 연출이 나온다(상자가 열리는 동안). 모델을 다 받아 붙으면 onReady(true)
 */
function RevealedCharacter({
  assetKey,
  rarity,
  skip,
  finish,
  delay,
  glowDelay,
  dance,
  cheer,
  onPhase,
  onReady,
}: {
  assetKey: string | null;
  rarity: ItemRarity;
  skip: boolean;
  finish: boolean;
  delay: number;
  glowDelay: number;
  dance: string | null;
  cheer: boolean;
  onPhase?: (phase: RevealPhase) => void;
  onReady: (ready: boolean) => void;
}) {
  const { glow, apex, spins, hold } = REVEAL_BY_RARITY[rarity];
  const style = { apex, spins, hold };
  // 숨어 기다리는 동안은 대기 동작, 튀어나올 때 공중 동작
  const [motion, setMotion] = useState<CharacterMotion>("idle");
  useLayoutEffect(() => {
    onReady(true);
    return () => onReady(false);
  }, [onReady]);
  return (
    <>
      {glow && <PedestalGlow token={glow} delay={skip ? 0 : glowDelay} finish={finish} />}
      {!skip && (
        <RevealEffects
          rarity={rarity}
          delay={glowDelay}
          end={delay - glowDelay + revealSeconds(style)}
          finish={finish}
        />
      )}
      <RevealAnimator
        style={style}
        skip={skip}
        finish={finish}
        delay={delay}
        onPhase={(phase) => {
          if (phase === "spawn" && !skip) setMotion("air");
          if (phase === "bounce") setMotion("celebrate");
          // 건너뛰어 착지 없이 끝났어도 기쁨 동작으로 결과를 보여 준다 (이미 기쁨 동작이면 그대로)
          if (phase === "idle" && !skip) setMotion("celebrate");
          onPhase?.(phase);
        }}
      >
        {assetKey && <CharacterModel assetKey={assetKey} motion={motion} dance={dance} cheer={cheer} />}
      </RevealAnimator>
    </>
  );
}

/** 3D 캐릭터 한 명: 무대 + 모델 (+ 등장 연출). 감싼 정사각형 칸을 채운다. next/dynamic(index.tsx)으로만 불러 쓴다 */
export default function Character3D({
  assetKey,
  reveal = false,
  rarity = "common",
  revealKey,
  finishReveal = false,
  chest = null,
  emptyReveal = false,
  dance = null,
  cheer = false,
  paused = false,
  onRevealPhase,
  onChestCue,
}: Character3DProps) {
  // 동작 줄이기 설정이면 연출 없이 바로 Idle, 춤도 추지 않는다
  const [skipReveal] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  // 등장할 캐릭터 모델이 준비되면 상자를 연다
  const [ready, setReady] = useState(false);

  return (
    <StageErrorBoundary
      resetKey={assetKey ?? ""}
      onError={() => onRevealPhase?.("idle")}
      fallback={
        assetKey && (
          <div className="flex size-full items-center justify-center">
            <Image src={previewUrl(assetKey)} alt="" width={64} height={64} unoptimized className="w-1/3" />
          </div>
        )
      }
    >
      <CharacterStage paused={paused}>
        {reveal ? (
          <>
            {chest && (
              <ChestModel
                tier={chest}
                rarity={rarity}
                open={ready}
                finish={finishReveal}
                still={skipReveal}
                onCue={onChestCue}
              />
            )}
            {/* 모델을 받는 동안에도 상자는 보이도록 캐릭터만 따로 기다린다 */}
            <Suspense fallback={null}>
              {assetKey || emptyReveal ? (
                <RevealedCharacter
                  key={revealKey}
                  assetKey={assetKey}
                  rarity={rarity}
                  skip={skipReveal}
                  finish={finishReveal}
                  delay={chest ? CHEST_REVEAL_DELAY : 0}
                  glowDelay={chest ? CHEST_LID_OPENS_AT : 0}
                  dance={skipReveal ? null : dance}
                  cheer={!skipReveal && cheer}
                  onPhase={onRevealPhase}
                  onReady={setReady}
                />
              ) : null}
            </Suspense>
          </>
        ) : assetKey ? (
          <CharacterModel assetKey={assetKey} dance={skipReveal ? null : dance} cheer={!skipReveal && cheer} />
        ) : null}
      </CharacterStage>
    </StageErrorBoundary>
  );
}
