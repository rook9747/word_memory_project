// 춤 자세(Moves)를 모델 부위의 회전 · 위치로 옮겨 three.js 클립으로 만든다.
// 모든 모델의 기본 자세는 회전이 없어서 각도를 그대로 쓰고, 위치는 기본 위치에 더한다
import {
  AnimationClip,
  Euler,
  MathUtils,
  Quaternion,
  QuaternionKeyframeTrack,
  VectorKeyframeTrack,
  type Object3D,
} from "three";
import type { CharacterKind } from "@/lib/avatar";
import { DANCE_BEAT_SECONDS, DANCES, isDanceKey, type Limb, type Moves } from "@/lib/dances";

// 춤 곡선을 초당 30번 찍어 둔다 (사이는 부드럽게 이어 붙는다)
const FPS = 30;

/** 춤에 쓰는 부위 (모델 노드 이름 그대로). 모델에 없는 부위는 건너뛴다 */
const PARTS = {
  human: ["root", "torso", "head", "arm-left", "arm-right", "leg-left", "leg-right"],
  animal: [
    "root",
    "body",
    "leg-front-left",
    "leg-front-right",
    "leg-back-left",
    "leg-back-right",
    "wing-left",
    "wing-right",
    "tail",
  ],
} as const;

type Vec3 = [number, number, number];
/** 모델 하나의 춤 정보: 종류 · 키(모델 단위) · 부위별 기본 위치 */
export type DanceRig = { kind: CharacterKind; height: number; rest: ReadonlyMap<string, Vec3> };
/** 부위 하나: 회전(도, XYZ) · 기본 위치에서 위로 뜨는 높이(키 1 기준) */
type Part = { rotation: Vec3; lift?: number };

export function danceRig(model: Object3D, kind: CharacterKind, height: number): DanceRig {
  const names: readonly string[] = PARTS[kind];
  const rest = new Map<string, Vec3>();
  model.traverse((node) => {
    if (names.includes(node.name) && !rest.has(node.name)) rest.set(node.name, [node.position.x, node.position.y, node.position.z]);
  });
  return { kind, height, rest };
}

/** 사람: 팔은 옆으로 든 뒤 앞으로, 상체는 기울기를 반쯤 되돌려 엉덩이로 흔드는 느낌 */
function humanPose(m: Moves): Record<string, Part> {
  return {
    root: { rotation: [0, m.turn, m.sway], lift: m.lift + 0.3 * m.bob },
    torso: { rotation: [m.nod * 0.25, m.twist, -m.sway * 0.5] },
    head: { rotation: [m.nod, m.look, m.tilt] },
    "arm-left": { rotation: [-m.armLeft.fwd, 0, m.armLeft.side - 90] },
    "arm-right": { rotation: [-m.armRight.fwd, 0, 90 - m.armRight.side] },
    "leg-left": { rotation: [-m.legLeft.fwd, 0, m.legLeft.side] },
    "leg-right": { rotation: [-m.legRight.fwd, 0, -m.legRight.side] },
  };
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
/** 앞다리: 팔을 든 만큼 앞으로 들고(최대 130도), 옆으로 벌리거나 모은 만큼 살짝 벌림 · 모음. out은 바깥쪽 방향 */
const frontLeg = (arm: Limb, out: number): Vec3 => [
  -clamp(Math.max(arm.fwd, arm.side - 45), 0, 130),
  0,
  out * clamp((arm.side - 45) * 0.35, -25, 25),
];
/** 날개(물고기는 지느러미): 팔을 든 만큼 위로 */
const wing = (arm: Limb, out: number): Vec3 => [-arm.fwd * 0.3, 0, out * (arm.side - 45) * 0.8];
const walkLeg = (leg: Limb, out: number): Vec3 => [-leg.fwd * 0.6, 0, out * leg.side * 0.6];

/** 동물: 날개가 있으면 날개가 팔이고 다리는 모두 걷는 다리, 없으면 앞다리가 팔. 고개 대신 몸이 끄덕인다 */
function animalPose(m: Moves, winged: boolean): Record<string, Part> {
  const pose: Record<string, Part> = {
    root: { rotation: [0, m.turn, m.sway], lift: m.lift },
    body: { rotation: [m.nod * 0.5, m.twist + m.look * 0.3, m.tilt * 0.6], lift: m.bob },
    tail: { rotation: [0, 0, m.tail] },
  };
  const left = { rotation: walkLeg(m.legLeft, 1) };
  const right = { rotation: walkLeg(m.legRight, -1) };
  if (winged) {
    pose["wing-left"] = { rotation: wing(m.armLeft, 1) };
    pose["wing-right"] = { rotation: wing(m.armRight, -1) };
    pose["leg-front-left"] = left;
    pose["leg-front-right"] = right;
  } else {
    pose["leg-front-left"] = { rotation: frontLeg(m.armLeft, 1) };
    pose["leg-front-right"] = { rotation: frontLeg(m.armRight, -1) };
  }
  pose["leg-back-left"] = left;
  pose["leg-back-right"] = right;
  return pose;
}

/** 춤(items.asset_key) 한 바퀴를 이 모델의 반복 클립으로. 모르는 춤이면 null */
export function danceClip(key: string, rig: DanceRig): AnimationClip | null {
  if (!isDanceKey(key)) return null;
  const dance = DANCES[key];
  const seconds = dance.beats * DANCE_BEAT_SECONDS;
  const frames = Math.round(seconds * FPS);
  const winged = rig.rest.has("wing-left") || rig.rest.has("wing-right");
  const times: number[] = [];
  const rotations = new Map<string, number[]>();
  const positions = new Map<string, number[]>();
  const previous = new Map<string, Quaternion>();
  const euler = new Euler();

  // 마지막 자세 = 처음 자세라 반복해도 끊기지 않는다
  for (let frame = 0; frame <= frames; frame++) {
    times.push((frame / frames) * seconds);
    const moves = dance.moves((frame / frames) * dance.beats);
    const pose = rig.kind === "human" ? humanPose(moves) : animalPose(moves, winged);
    for (const [name, part] of Object.entries(pose)) {
      const rest = rig.rest.get(name);
      if (!rest) continue;
      const [x, y, z] = part.rotation.map((degrees) => degrees * MathUtils.DEG2RAD);
      const quaternion = new Quaternion().setFromEuler(euler.set(x, y, z, "XYZ"));
      // 같은 회전의 두 표현 중 앞 프레임에 가까운 쪽을 골라 한 바퀴 돌 때도 짧게 이어지게
      const before = previous.get(name);
      if (before && before.dot(quaternion) < 0) quaternion.set(-quaternion.x, -quaternion.y, -quaternion.z, -quaternion.w);
      previous.set(name, quaternion);
      const values = rotations.get(name) ?? [];
      values.push(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
      rotations.set(name, values);
      if (part.lift !== undefined) {
        const lifted = positions.get(name) ?? [];
        lifted.push(rest[0], rest[1] + part.lift * rig.height, rest[2]);
        positions.set(name, lifted);
      }
    }
  }

  const tracks = [
    ...[...rotations].map(([name, values]) => new QuaternionKeyframeTrack(`${name}.quaternion`, times, values)),
    ...[...positions].map(([name, values]) => new VectorKeyframeTrack(`${name}.position`, times, values)),
  ];
  return new AnimationClip(`dance:${key}`, seconds, tracks);
}
