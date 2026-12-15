"use client";

import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AnimationClip,
  AnimationMixer,
  Box3,
  LoopRepeat,
  Vector3,
  type AnimationAction,
  type AnimationMixerEventMap,
} from "three";
import { clone as cloneWithSkeleton } from "three/addons/utils/SkeletonUtils.js";
import { characterClips, characterKind, modelUrl } from "@/lib/avatar";
import { danceClip, danceRig } from "@/lib/dance-clip";

/** 모델이 하는 동작: 대기 · 공중 · 착지 후 기쁨(끝나면 대기로) */
export type CharacterMotion = "idle" | "air" | "celebrate";

// 받침대 위에 세울 크기: 키 1. 사람 모델은 기본 자세(팔 벌림)가 넓어서 너비는 넉넉히 1.2까지만 막는다
const FIT_HEIGHT = 1;
const FIT_WIDTH = 1.2;
const FADE_SECONDS = 0.15;

/**
 * asset_key의 3D 모델: 크기를 맞춰 받침대 윗면(y=0) 가운데에 세우고 motion에 맞는 클립을 튼다.
 * dance(춤의 asset_key)가 있으면 대기 자리에서 그 춤을 되풀이하고, 춤이 없는데 cheer면 대기 대신 기쁨 동작을 되풀이한다(시상대)
 */
export function CharacterModel({
  assetKey,
  motion = "idle",
  dance = null,
  cheer = false,
}: {
  assetKey: string;
  motion?: CharacterMotion;
  dance?: string | null;
  cheer?: boolean;
}) {
  // 압축 디코더(외부 CDN)를 쓰지 않는 모델이라 Draco · Meshopt를 끈다
  const { scene, animations } = useGLTF(modelUrl(assetKey), false, false);

  // 캐시된 원본을 여러 화면이 함께 쓰므로 뼈대까지 복제한다
  const { model, scale, offset, height } = useMemo(() => {
    const model = cloneWithSkeleton(scene);
    model.traverse((node) => {
      // 클립이 자세를 바꿔도 화면 밖으로 판단해 사라지지 않게
      node.frustumCulled = false;
    });
    model.updateMatrixWorld(true);
    const box = new Box3().setFromObject(model);
    const size = box.getSize(new Vector3());
    const fit = Math.min(FIT_HEIGHT / size.y, FIT_WIDTH / Math.max(size.x, size.z));
    const scale = Number.isFinite(fit) && fit > 0 ? fit : 1;
    const center = box.getCenter(new Vector3());
    const offset: [number, number, number] = [-center.x * scale, -box.min.y * scale, -center.z * scale];
    return { model, scale, offset, height: size.y };
  }, [scene]);
  // 춤 클립은 모델마다 부위 · 키에 맞춰 만든다 (바꾼 춤 클립은 모델이 사라질 때 함께 정리된다)
  const kind = characterKind(assetKey);
  const danceLoop = useMemo(
    () => (dance ? danceClip(dance, danceRig(model, kind, height)) : null),
    [dance, model, kind, height],
  );

  const mixer = useMemo(() => new AnimationMixer(model), [model]);
  const current = useRef<AnimationAction | null>(null);
  useFrame((_, delta) => mixer.update(delta));
  useEffect(
    () => () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      current.current = null;
    },
    [mixer, model],
  );

  useEffect(() => {
    const clips = characterClips(assetKey);
    const byName = (name: string) => AnimationClip.findByName(animations, name);
    // 대기 자리: 춤이 있으면 춤, 없으면 대기 동작(cheer면 기쁨 동작)
    const rest = danceLoop ?? byName(cheer ? clips.celebrate : clips.idle);
    function play(clip: AnimationClip | null, times: number) {
      if (!clip) return;
      const action = mixer.clipAction(clip);
      const previous = current.current;
      action.reset().setLoop(LoopRepeat, times);
      action.clampWhenFinished = times !== Infinity;
      if (previous && previous !== action) action.crossFadeFrom(previous, FADE_SECONDS, false);
      action.play();
      current.current = action;
    }

    if (motion === "air") {
      play(byName(clips.air ?? clips.idle), clips.air ? 1 : Infinity);
      return;
    }
    if (motion === "idle") {
      play(rest, Infinity);
      return;
    }
    play(byName(clips.celebrate), clips.times);
    const onFinished = (event: AnimationMixerEventMap["finished"]) => {
      if (event.action === current.current) play(rest, Infinity);
    };
    mixer.addEventListener("finished", onFinished);
    return () => mixer.removeEventListener("finished", onFinished);
  }, [motion, assetKey, animations, mixer, danceLoop, cheer]);

  return (
    <group scale={scale} position={offset}>
      <primitive object={model} />
    </group>
  );
}
