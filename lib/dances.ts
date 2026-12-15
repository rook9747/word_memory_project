// 춤: 박자(b, 0부터)마다 몸을 어떻게 움직일지 정한다. 사람 · 동물이 같은 춤을 함께 쓰고,
// 모델 부위로 옮기는 것은 dance-clip.ts (사람은 팔 · 다리, 동물은 앞다리 · 날개 · 뒷다리로)

/** 120BPM: 한 박에 0.5초 */
export const DANCE_BEAT_SECONDS = 0.5;

/** 팔 · 다리 자세(도). side: 옆으로 든 각도(팔은 0 차렷 · 90 옆으로 쭉 · 180 만세, 음수는 몸 앞으로 모음), fwd: 앞으로 든 각도 */
export type Limb = { side: number; fwd: number };

/** 한 순간의 춤 자세. 높이는 키 1 기준, 각도는 도 */
export type Moves = {
  /** 몸 전체가 뜸 */
  lift: number;
  /** 몸통만 들썩 (동물. 사람은 조금 뜨는 것으로) */
  bob: number;
  /** 발을 축으로 좌우로 기울기 */
  sway: number;
  /** 제자리 돌기 */
  turn: number;
  /** 고개(동물은 몸) 앞으로 끄덕 */
  nod: number;
  /** 고개 갸웃 */
  tilt: number;
  /** 고개 돌리기 */
  look: number;
  /** 몸통 비틀기 */
  twist: number;
  armLeft: Limb;
  armRight: Limb;
  legLeft: Limb;
  legRight: Limb;
  /** 꼬리 흔들기 */
  tail: number;
};

type Pose = Partial<Moves>;
type Dance = { beats: number; moves: (b: number) => Moves };

// 가만히 선 자세: 팔은 대기 동작처럼 45도 벌림
const REST: Moves = {
  lift: 0,
  bob: 0,
  sway: 0,
  turn: 0,
  nod: 0,
  tilt: 0,
  look: 0,
  twist: 0,
  armLeft: { side: 45, fwd: 0 },
  armRight: { side: 45, fwd: 0 },
  legLeft: { side: 0, fwd: 0 },
  legRight: { side: 0, fwd: 0 },
  tail: 0,
};
const full = (pose: Pose): Moves => ({ ...REST, ...pose });

// 시간 도우미 (b: 박)
const TAU = Math.PI * 2;
const frac = (b: number) => b - Math.floor(b);
const mod = (b: number, n: number) => ((b % n) + n) % n;
const clamp01 = (t: number) => Math.min(Math.max(t, 0), 1);
const smooth = (t: number) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** period박에 한 번 도는 사인 (-1 ~ 1) */
const wave = (b: number, period: number, shift = 0) => Math.sin((TAU * (b - shift)) / period);
/** 박자에 0, 반 박에 1 */
const pulse = (b: number) => Math.sin(Math.PI * b) ** 2;
/** 한 박에 한 번 뛰는 포물선: 박자에 착지(0), 반 박에 꼭대기(1) */
const hop = (b: number) => {
  const f = frac(b);
  return 4 * f * (1 - f);
};

// 자세 섞기: 도는 각도는 가까운 쪽으로(360도와 0도는 같은 자세)
const mixAngle = (a: number, b: number, t: number) => a + (mod(b - a + 180, 360) - 180) * t;
const mixLimb = (a: Limb, b: Limb, t: number): Limb => ({ side: lerp(a.side, b.side, t), fwd: lerp(a.fwd, b.fwd, t) });
function mix(a: Moves, b: Moves, t: number): Moves {
  return {
    lift: lerp(a.lift, b.lift, t),
    bob: lerp(a.bob, b.bob, t),
    sway: mixAngle(a.sway, b.sway, t),
    turn: mixAngle(a.turn, b.turn, t),
    nod: mixAngle(a.nod, b.nod, t),
    tilt: mixAngle(a.tilt, b.tilt, t),
    look: mixAngle(a.look, b.look, t),
    twist: mixAngle(a.twist, b.twist, t),
    armLeft: mixLimb(a.armLeft, b.armLeft, t),
    armRight: mixLimb(a.armRight, b.armRight, t),
    legLeft: mixLimb(a.legLeft, b.legLeft, t),
    legRight: mixLimb(a.legRight, b.legRight, t),
    tail: mixAngle(a.tail, b.tail, t),
  };
}

/** 박마다 자세를 하나씩: 박이 바뀔 때 snap박 동안 빠르게 넘어가고 나머지는 멈춘다 */
function steps(poses: readonly Pose[], b: number, snap: number): Moves {
  const n = Math.floor(b);
  const from = full(poses[mod(n - 1, poses.length)]);
  const to = full(poses[mod(n, poses.length)]);
  return mix(from, to, smooth(frac(b) / snap));
}

/** 춤 여러 개를 차례로: 바뀌기 전 반 박 동안 다음 춤으로 섞는다 (마지막에서 처음으로도) */
function medley(parts: readonly Dance[], b: number): Moves {
  const total = parts.reduce((sum, part) => sum + part.beats, 0);
  let local = mod(b, total);
  let index = 0;
  while (local >= parts[index].beats) {
    local -= parts[index].beats;
    index++;
  }
  const part = parts[index];
  const current = part.moves(local);
  const blend = smooth((local - (part.beats - 0.5)) / 0.5);
  if (blend <= 0) return current;
  return mix(current, parts[(index + 1) % parts.length].moves(local - part.beats), blend);
}

/** 들썩들썩: 반 박마다 들썩이며 팔을 번갈아 앞뒤로, 박자에 고개 끄덕 */
function bounce(b: number): Moves {
  const up = pulse(b);
  const swing = wave(b, 2);
  return full({
    lift: 0.02 * up,
    bob: 0.07 * up,
    nod: 8 - 12 * up,
    sway: 3 * swing,
    twist: 10 * swing,
    armLeft: { side: 25, fwd: 35 * swing },
    armRight: { side: 25, fwd: -35 * swing },
    legLeft: { side: 0, fwd: 14 * Math.max(0, swing) },
    legRight: { side: 0, fwd: 14 * Math.max(0, -swing) },
    tail: 25 * wave(b, 1),
  });
}

/** 살랑살랑: 두 박에 한 번 좌우로 기울며 팔이 늦게 따라온다 */
function sway(b: number): Moves {
  const side = wave(b, 2);
  const lag = wave(b, 2, 0.3);
  return full({
    sway: 7 * side,
    tilt: -6 * side,
    twist: 6 * side,
    bob: 0.03 * pulse(b),
    armLeft: { side: 50 + 30 * lag, fwd: 10 },
    armRight: { side: 50 - 30 * lag, fwd: 10 },
    legLeft: { side: 4 + 4 * side, fwd: 0 },
    legRight: { side: 4 - 4 * side, fwd: 0 },
    tail: 30 * lag,
  });
}

/** 짝짝 박수: 박자마다 손뼉, 앞에서 네 번 · 머리 위에서 네 번 */
function clap(b: number): Moves {
  const p = mod(b, 8);
  // 손이 벌어진 반 박 사이에 위 · 아래로 옮긴다
  const high = p < 4 ? smooth((p - 3.25) / 0.5) : 1 - smooth((p - 7.25) / 0.5);
  const shut = (1 - pulse(b)) ** 2;
  const open = { side: lerp(55, 130, high), fwd: lerp(55, 20, high) };
  const closed = { side: lerp(-35, 200, high), fwd: lerp(80, 10, high) };
  const arm = mixLimb(open, closed, shut);
  return full({
    lift: 0.015 * pulse(b),
    bob: 0.04 * pulse(b),
    nod: 10 * shut - 3,
    sway: 3 * wave(b, 2),
    armLeft: arm,
    armRight: arm,
    tail: 20 * wave(b, 1),
  });
}

/** 깡충깡충: 박마다 뛰어 공중에서 1/4바퀴 돌아 착지, 뜰 때 만세 */
function hopping(b: number): Moves {
  const air = hop(b);
  return full({
    lift: 0.12 * air,
    bob: 0.04 * air,
    turn: 90 * (Math.floor(b) + smooth(frac(b))),
    nod: -8 * air,
    armLeft: { side: 40 + 100 * air, fwd: 10 },
    armRight: { side: 40 + 100 * air, fwd: 10 },
    legLeft: { side: 5, fwd: 30 * air },
    legRight: { side: 5, fwd: 30 * air },
    tail: 30 * air,
  });
}

const ARM_DOWN: Limb = { side: 10, fwd: 0 };
const ARM_FRONT: Limb = { side: 5, fwd: 90 };
const ARM_OUT: Limb = { side: 90, fwd: 0 };
const ARM_UP: Limb = { side: 175, fwd: 0 };
// 로봇 춤 자세 8개 (박마다 하나)
const ROBOT: readonly Pose[] = [
  { armLeft: ARM_FRONT, armRight: ARM_DOWN, legLeft: { side: 0, fwd: 15 }, tail: 30 },
  { armLeft: ARM_DOWN, armRight: ARM_FRONT, legRight: { side: 0, fwd: 15 }, tail: -30 },
  { armLeft: ARM_OUT, armRight: ARM_OUT, look: 35, tail: 30 },
  { armLeft: ARM_OUT, armRight: ARM_OUT, look: -35, tail: -30 },
  { armLeft: ARM_UP, armRight: ARM_DOWN, tilt: 12, twist: 15, tail: 30 },
  { armLeft: ARM_DOWN, armRight: ARM_UP, tilt: -12, twist: -15, tail: -30 },
  { armLeft: ARM_FRONT, armRight: ARM_FRONT, turn: 30, nod: 10, tail: 30 },
  { armLeft: ARM_FRONT, armRight: ARM_FRONT, turn: -30, nod: 10, tail: -30 },
];

/** 로봇 춤: 박마다 딱딱 끊어 자세를 바꾸고, 바꿀 때 톡 튄다 */
function robot(b: number): Moves {
  const pop = Math.sin(Math.PI * clamp01(frac(b) / 0.25));
  return { ...steps(ROBOT, b, 0.25), lift: 0.02 * pop, bob: 0.03 * pop };
}

/** 만세 웨이브: 두 팔을 들고 박마다 번갈아 들썩, 네 박에 한 번 좌우로 크게 */
function waving(b: number): Moves {
  const side = wave(b, 4);
  const pump = wave(b, 1);
  return full({
    sway: 6 * side,
    twist: 5 * side,
    tilt: -5 * side,
    nod: -6,
    lift: 0.015 * pulse(b),
    bob: 0.04 * pulse(b),
    armLeft: { side: 150 + 22 * pump + 10 * side, fwd: 15 },
    armRight: { side: 150 - 22 * pump - 10 * side, fwd: 15 },
    tail: 35 * pump,
  });
}

const ARMS_V: Limb = { side: 145, fwd: 10 };
// 빙글빙글: 팔 벌려 한 바퀴 → 짜잔 → 반대로 한 바퀴 → 한 팔 들고 포즈
const SPIN: readonly Dance[] = [
  {
    beats: 2,
    moves: (p) =>
      full({ turn: 360 * smooth(p / 2), lift: 0.04 * Math.sin((Math.PI * p) / 2), nod: -6, armLeft: ARM_OUT, armRight: ARM_OUT, tail: 40 }),
  },
  {
    beats: 2,
    moves: (p) => full({ lift: p < 1 ? 0.06 * hop(p) : 0, bob: 0.03 * pulse(p), nod: -8, armLeft: ARMS_V, armRight: ARMS_V, tail: 30 }),
  },
  {
    beats: 2,
    moves: (p) =>
      full({ turn: -360 * smooth(p / 2), lift: 0.04 * Math.sin((Math.PI * p) / 2), nod: -6, armLeft: ARM_OUT, armRight: ARM_OUT, tail: -40 }),
  },
  {
    beats: 2,
    moves: (p) =>
      full({
        tilt: 10,
        sway: -5,
        nod: -4,
        bob: 0.03 * pulse(p),
        armLeft: ARM_UP,
        armRight: { side: 30, fwd: 40 },
        tail: 30 * wave(p, 1),
      }),
  },
];
const spin = (b: number) => medley(SPIN, b);

/** 디스코: 오른팔로 위를 찔렀다 반대쪽 아래로, 엉덩이 · 고개가 따라감 */
function disco(b: number): Moves {
  const down = (1 - Math.cos(Math.PI * b)) / 2;
  return full({
    sway: 6 - 12 * down,
    look: 20 - 40 * down,
    tilt: -4 + 8 * down,
    bob: 0.04 * pulse(b),
    lift: 0.015 * pulse(b),
    armRight: { side: lerp(150, -20, down), fwd: lerp(20, 35, down) },
    armLeft: { side: 25, fwd: -10 },
    legRight: { side: lerp(12, 0, down), fwd: 0 },
    tail: 30 * wave(b, 1),
  });
}

const FINALE = full({ lift: 0.03, bob: 0.05, nod: -10, armLeft: ARMS_V, armRight: ARMS_V, tail: 40 });
// 슈퍼스타: 디스코 → 깡충 → 빙글 돌고 짜잔 → 웨이브 뒤 마지막 포즈 (16박)
const SUPERSTAR: readonly Dance[] = [
  { beats: 4, moves: disco },
  { beats: 4, moves: hopping },
  { beats: 4, moves: spin },
  { beats: 4, moves: (p) => mix(waving(p), FINALE, smooth((p - 2.5) / 0.5)) },
];

export const DANCES = {
  "dance-bounce": { beats: 8, moves: bounce },
  "dance-sway": { beats: 8, moves: sway },
  "dance-clap": { beats: 8, moves: clap },
  "dance-hop": { beats: 8, moves: hopping },
  "dance-robot": { beats: 8, moves: robot },
  "dance-wave": { beats: 8, moves: waving },
  "dance-spin": { beats: 8, moves: spin },
  "dance-superstar": { beats: 16, moves: (b) => medley(SUPERSTAR, b) },
} satisfies Record<string, Dance>;

export type DanceKey = keyof typeof DANCES;
export const isDanceKey = (key: string): key is DanceKey => Object.hasOwn(DANCES, key);
