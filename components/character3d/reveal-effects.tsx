"use client";

import { Sparkles } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import {
  BackSide,
  CanvasTexture,
  Color,
  Matrix4,
  Vector3,
  type BufferGeometry,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type Points,
  type PointsMaterial,
  type Sprite,
  type SpriteMaterial,
} from "three";
import { tokenColor } from "@/components/character3d/character-stage";
import { REVEAL_BY_RARITY, type ItemRarity } from "@/lib/constants";

// 크기 단위는 캐릭터 키(1), 무대 바닥(받침대 윗면) 그룹 안. 시간 0은 상자 뚜껑이 펑 열리는 순간
const CHEST_TOP = 0.42;
// 뚜껑이 열릴 때 번쩍임: 커지며 옅어진다
const FLASH = { seconds: 0.5, from: 0.3, to: 2.4 } as const;
// 상자에서 위로 솟는 빛기둥: 솟았다가 상자가 사라질 즈음 옅어진다
const SHAFT = { grow: 0.18, fadeFrom: 0.3, fade: 0.5, height: 1.7, top: 0.5, bottom: 0.3, opacity: 0.75 } as const;
// 터지는 반짝이: 위쪽으로 퍼지며 떨어지다 사라진다 (spread: 위에서 벌어지는 각도, 라디안)
const SPARK = { life: 1.3, slow: 1.2, fast: 2.6, spread: 1, gravity: 3.2, size: 0.075 } as const;
// 위에서 쏘는 조명(에픽 · 전설): 바깥쪽을 비추다 받침대로 모이고 살짝 흔들리다, 등장 연출이 끝나면 꺼진다
// (width: 받침대 쪽 빛줄기 너비, narrow: 광원 쪽 너비 비율)
const SPOT = {
  y: 2.6,
  z: -0.6,
  x: 1.25,
  reach: 0.9,
  fadeIn: 0.35,
  converge: 0.8,
  swing: 0.08,
  fadeOut: 0.6,
  opacity: 0.6,
  width: 1.04,
  narrow: 0.08,
} as const;
// 조명이 켜진 뒤 캐릭터 둘레를 떠도는 반짝임 (결과 화면에서도 남는다)
const TWINKLE_FROM = 0.15;
const NO_GLOW = "#ffffff";
// 탭이 가려졌다 돌아오면 delta가 커지므로 한 프레임에 이만큼만 진행
const MAX_STEP = 0.1;
// 프레임마다 쓰는 계산용 값 (useFrame은 차례로 돌므로 함께 써도 된다)
const TARGET = new Vector3();
const AXIS = new Vector3();
const CAMERA = new Vector3();
const RIGHT = new Vector3();
const FACING = new Vector3();
const BASIS = new Matrix4();

const clamp01 = (p: number) => Math.min(Math.max(p, 0), 1);
const easeOutCubic = (p: number) => 1 - (1 - p) ** 3;
// 렌더 중에 Math.random을 부르지 않도록, 번호로 정해지는 0~1 값
const noise = (index: number, salt: number) => {
  const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
};

let textures: { dot: CanvasTexture; shaft: CanvasTexture; spot: CanvasTexture } | null = null;

/** 세로 알파 맵(흰색일수록 진하게, 캔버스 위쪽이 기둥 위쪽) */
function verticalTexture(stops: [number, string][]) {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createLinearGradient(0, 0, 0, 64);
    for (const [at, color] of stops) gradient.addColorStop(at, color);
    context.fillStyle = gradient;
    context.fillRect(0, 0, 1, 64);
  }
  return new CanvasTexture(canvas);
}

/**
 * 조명 빛줄기 알파 맵: 위(광원)는 좁고 아래(받침대)는 넓고 진하게, 양옆과 아래 끝은 부드럽게 사라진다.
 * 광원은 무대 위 끝보다 높아서, 위쪽은 아예 옅게 시작해야 무대 끝에서 잘린 선이 보이지 않는다
 */
function beamTexture() {
  const width = 64;
  const height = 128;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context) {
    const image = context.createImageData(width, height);
    for (let y = 0; y < height; y++) {
      const down = y / (height - 1);
      const half = 0.5 * (SPOT.narrow + (1 - SPOT.narrow) * down);
      // 무대 위 끝은 광원에서 빛줄기 길이의 1/3쯤 내려온 곳
      const appear = clamp01((down - 0.3) / 0.35);
      const strength = appear * appear * (3 - 2 * appear) * (0.35 + 0.65 * down) * Math.min((1 - down) / 0.12, 1);
      for (let x = 0; x < width; x++) {
        const across = Math.abs((x + 0.5) / width - 0.5) / half;
        const value = Math.round(255 * strength * Math.max(1 - across * across, 0) ** 2);
        image.data.set([value, value, value, 255], (y * width + x) * 4);
      }
    }
    context.putImageData(image, 0, 0);
  }
  return new CanvasTexture(canvas);
}

/** 번쩍임 · 반짝이(가운데가 진한 동그라미) · 빛기둥 · 조명 그림. 모든 무대가 함께 쓴다 */
function effectTextures() {
  if (textures) return textures;
  const dot = document.createElement("canvas");
  dot.width = 64;
  dot.height = 64;
  const context = dot.getContext("2d");
  if (context) {
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.35, "rgba(255,255,255,0.6)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);
  }
  textures = {
    dot: new CanvasTexture(dot),
    shaft: verticalTexture([
      [0, "#000000"],
      [0.55, "#3a3a3a"],
      [1, "#ffffff"],
    ]),
    spot: beamTexture(),
  };
  return textures;
}

/** 반짝이마다 날아가는 속도(위쪽 원뿔 안) · 처음 자리(상자 윗면) · 색(등급 색과 흰색 사이) */
function makeSparks(count: number, color: string) {
  const velocity = new Float32Array(count * 3);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const base = new Color(color);
  const white = new Color(NO_GLOW);
  const mixed = new Color();
  for (let i = 0; i < count; i++) {
    const around = noise(i, 1) * Math.PI * 2;
    const tilt = noise(i, 2) * SPARK.spread;
    const speed = SPARK.slow + noise(i, 3) * (SPARK.fast - SPARK.slow);
    velocity.set(
      [Math.sin(tilt) * Math.cos(around) * speed, Math.cos(tilt) * speed, Math.sin(tilt) * Math.sin(around) * speed],
      i * 3,
    );
    positions[i * 3 + 1] = CHEST_TOP;
    mixed.copy(base).lerp(white, noise(i, 4) * 0.6);
    colors.set([mixed.r, mixed.g, mixed.b], i * 3);
  }
  return { velocity, positions, colors };
}

/**
 * 상자가 열릴 때의 빛 연출: 번쩍임 · 위로 솟는 빛기둥 · 터지는 반짝이, 에픽 · 전설은 위에서 쏘는 조명과 떠도는 반짝임.
 * delay초 뒤(뚜껑이 열릴 때) 시작하고, 조명은 end초(뚜껑이 열린 뒤 등장 연출이 끝날 때까지) 뒤 꺼진다.
 * finish면 바로 끝난 모습(떠도는 반짝임만). 동작 줄이기면 쓰지 않는다. 무대 바닥 그룹 안에 둔다
 */
export function RevealEffects({
  rarity,
  delay,
  end,
  finish = false,
}: {
  rarity: ItemRarity;
  delay: number;
  end: number;
  finish?: boolean;
}) {
  const { glow, spotlights, sparks } = REVEAL_BY_RARITY[rarity];
  const [setup] = useState(() => {
    const color = glow ? tokenColor(glow, NO_GLOW) : NO_GLOW;
    return {
      color,
      // 번쩍임은 가운데가 더 하얗게
      flashColor: `#${new Color(color).lerp(new Color(NO_GLOW), 0.5).getHexString()}`,
      maps: effectTextures(),
      sparks: makeSparks(sparks, color),
      spots: Array.from({ length: spotlights }, (_, index) => {
        // 조명이 여러 개면 왼쪽 ~ 오른쪽에 고르게 (-1 ~ 1)
        const side = spotlights === 1 ? 0 : (index / (spotlights - 1)) * 2 - 1;
        return { side, source: new Vector3(side * SPOT.x, SPOT.y, SPOT.z) };
      }),
    };
  });
  const elapsed = useRef(-delay);
  const flash = useRef<Sprite>(null);
  const flashMaterial = useRef<SpriteMaterial>(null);
  const shaft = useRef<Group>(null);
  const shaftMaterial = useRef<MeshBasicMaterial>(null);
  const sparkPoints = useRef<Points>(null);
  const sparkGeometry = useRef<BufferGeometry>(null);
  const sparkMaterial = useRef<PointsMaterial>(null);
  const spotMeshes = useRef<(Mesh | null)[]>([]);
  const spotMaterials = useRef<(MeshBasicMaterial | null)[]>([]);
  const twinkle = useRef<Group>(null);

  useFrame((state, delta) => {
    elapsed.current = finish
      ? Math.max(elapsed.current, end + SPOT.fadeOut)
      : elapsed.current + Math.min(delta, MAX_STEP);
    const t = elapsed.current;

    const flashP = t / FLASH.seconds;
    if (flash.current && flashMaterial.current) {
      flash.current.visible = flashP >= 0 && flashP < 1;
      flash.current.scale.setScalar(FLASH.from + (FLASH.to - FLASH.from) * easeOutCubic(clamp01(flashP)));
      flashMaterial.current.opacity = (1 - clamp01(flashP)) ** 2;
    }

    if (shaft.current && shaftMaterial.current) {
      shaft.current.visible = t >= 0 && t < SHAFT.fadeFrom + SHAFT.fade;
      shaft.current.scale.y = Math.max(easeOutCubic(clamp01(t / SHAFT.grow)), 0.001);
      shaftMaterial.current.opacity = SHAFT.opacity * (1 - clamp01((t - SHAFT.fadeFrom) / SHAFT.fade));
    }

    if (sparkPoints.current && sparkGeometry.current && sparkMaterial.current) {
      const live = t >= 0 && t < SPARK.life;
      sparkPoints.current.visible = live;
      if (live) {
        const { velocity } = setup.sparks;
        const position = sparkGeometry.current.attributes.position;
        for (let i = 0; i < position.count; i++) {
          position.setXYZ(
            i,
            velocity[i * 3] * t,
            CHEST_TOP + velocity[i * 3 + 1] * t - 0.5 * SPARK.gravity * t * t,
            velocity[i * 3 + 2] * t,
          );
        }
        position.needsUpdate = true;
        sparkMaterial.current.opacity = 1 - (t / SPARK.life) ** 2;
      }
    }

    const strength = clamp01(t / SPOT.fadeIn) * (1 - clamp01((t - end) / SPOT.fadeOut));
    const converge = easeOutCubic(clamp01(t / SPOT.converge));
    setup.spots.forEach((spot, index) => {
      const mesh = spotMeshes.current[index];
      const material = spotMaterials.current[index];
      if (!mesh || !material) return;
      mesh.visible = strength > 0;
      if (!mesh.visible) return;
      material.opacity = SPOT.opacity * strength;
      // 비추는 곳(받침대 위 x)이 바깥에서 가운데로 모이고, 모인 뒤에는 조명마다 다르게 살짝 흔들린다
      const sway = Math.sin(t * 1.7 + index * 2.1) * SPOT.swing * converge;
      TARGET.set(spot.side * SPOT.reach * (1 - converge) + sway, 0, 0);
      AXIS.subVectors(spot.source, TARGET);
      const length = AXIS.length();
      AXIS.divideScalar(length);
      mesh.position.addVectors(spot.source, TARGET).multiplyScalar(0.5);
      // 빛줄기 판을 조명 방향으로 세우고 카메라 쪽으로 돌린다 (어디서 봐도 가장자리가 부드럽게 보이도록)
      mesh.parent?.worldToLocal(CAMERA.copy(state.camera.position));
      RIGHT.crossVectors(AXIS, CAMERA.sub(mesh.position)).normalize();
      FACING.crossVectors(RIGHT, AXIS);
      mesh.quaternion.setFromRotationMatrix(BASIS.makeBasis(RIGHT, AXIS, FACING));
      mesh.scale.set(SPOT.width, length, 1);
    });

    if (twinkle.current) twinkle.current.visible = t >= TWINKLE_FROM;
  });

  return (
    <>
      <sprite ref={flash} position={[0, CHEST_TOP + 0.05, 0.15]} visible={false} renderOrder={10}>
        <spriteMaterial
          ref={flashMaterial}
          map={setup.maps.dot}
          color={setup.flashColor}
          transparent
          opacity={0}
          depthWrite={false}
          depthTest={false}
        />
      </sprite>
      {/* 뒤쪽 안벽만 그려 앞에서 튀어나오는 캐릭터 색을 덮지 않는다. 아래가 원점이라 세로로 늘리면 위로 솟는다 */}
      <group ref={shaft} position-y={CHEST_TOP} visible={false}>
        <mesh position-y={SHAFT.height / 2} renderOrder={-1}>
          <cylinderGeometry args={[SHAFT.top, SHAFT.bottom, SHAFT.height, 48, 1, true]} />
          <meshBasicMaterial
            ref={shaftMaterial}
            color={setup.color}
            alphaMap={setup.maps.shaft}
            transparent
            opacity={0}
            depthWrite={false}
            side={BackSide}
          />
        </mesh>
      </group>
      <points ref={sparkPoints} visible={false} frustumCulled={false}>
        <bufferGeometry ref={sparkGeometry}>
          <bufferAttribute attach="attributes-position" args={[setup.sparks.positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[setup.sparks.colors, 3]} />
        </bufferGeometry>
        <pointsMaterial
          ref={sparkMaterial}
          map={setup.maps.dot}
          size={SPARK.size}
          vertexColors
          transparent
          depthWrite={false}
        />
      </points>
      {/* 조명 빛줄기: 크기 1 판을 비추는 곳까지 늘린다. 위(광원 쪽)는 좁고 옅고 받침대 쪽이 넓고 진하다 */}
      {setup.spots.map((spot, index) => (
        <mesh
          key={spot.side}
          ref={(mesh) => {
            spotMeshes.current[index] = mesh;
          }}
          visible={false}
          renderOrder={-1}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            ref={(material) => {
              spotMaterials.current[index] = material;
            }}
            color={setup.color}
            alphaMap={setup.maps.spot}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
      ))}
      {spotlights > 0 && (
        <group ref={twinkle} visible={false}>
          <Sparkles
            count={spotlights * 14}
            scale={[1.7, 1.5, 1.2]}
            position-y={0.75}
            size={spotlights > 2 ? 5 : 4}
            speed={0.45}
            noise={0.6}
            color={setup.color}
          />
        </group>
      )}
    </>
  );
}
