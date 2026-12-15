// 캐릭터 획득 연출: 시간(초) → 받침대 위 자세. 모델과 상관없는 계산이라 어떤 캐릭터에도 같이 쓴다
// Spawn(받침대 속에서 커지며 튀어나옴) → Jump(회전하며 포물선) → Bounce(착지 후 통통) → Idle

export type RevealPhase = "spawn" | "jump" | "bounce" | "idle";
export type RevealPose = { phase: RevealPhase; y: number; rotY: number; scaleY: number; scaleXZ: number };
/** 등급마다 다른 값: 점프 꼭대기 높이(캐릭터 키 1 기준) · 공중에서 도는 바퀴 수 · 착지한 뒤 머무는 초(에픽 · 전설 조명) */
export type RevealStyle = { apex: number; spins: number; hold?: number };

// 높이 단위는 캐릭터 키(1). 출발점은 받침대 속(윗면 y=0, 높이 0.34)
const START_Y = -0.34;
// 중력이 같아서 높이 뛸수록 오래 떠 있다 (꼭대기 0.42면 0.42초 만에 올라감)
const GRAVITY = 8.6;
const SPAWN = 0.22;
const BOUNCE = 0.6;

const START_SCALE = 0.3;
// 착지 스프링: 떨어질 때 늘어난 만큼(scaleY - 1)에서 시작해 빠르게 눌렸다가 잦아든다
const LAND_STRETCH = 0.08;
const LAND_SPEED = -6;
const SPRING_DECAY = 5.5;
const SPRING_FREQ = Math.PI * 2 * 2.4;
// 눌렸다 펴질 때 살짝 한 번 더 뜨는 높이와 구간
const HOP_Y = 0.07;
const HOP_FROM = 0.1;
const HOP_SECONDS = 0.24;

const easeOutCubic = (p: number) => 1 - (1 - p) ** 3;
function easeOutBack(p: number) {
  const c1 = 1.70158;
  return 1 + (c1 + 1) * (p - 1) ** 3 + c1 * (p - 1) ** 2;
}
const clamp01 = (p: number) => Math.min(Math.max(p, 0), 1);

/** 늘어나고 눌린 정도(scaleY)를 부피가 같도록 가로 · 깊이에 나눈다 */
const stretch = (scaleY: number, size = 1) => ({ scaleY: scaleY * size, scaleXZ: size / Math.sqrt(scaleY) });

/** 올라가는 시간 · 떨어지는 시간 · 공중에 있는 시간 */
function airTimes(apex: number) {
  const rise = Math.sqrt((2 * (apex - START_Y)) / GRAVITY);
  const fall = Math.sqrt((2 * apex) / GRAVITY);
  return { rise, fall, air: rise + fall };
}

/** 연출 전체 길이(초) */
export const revealSeconds = (style: RevealStyle) => airTimes(style.apex).air + BOUNCE + (style.hold ?? 0);

export function revealPose(t: number, style: RevealStyle): RevealPose {
  const { rise, fall, air } = airTimes(style.apex);
  if (t >= revealSeconds(style)) return { phase: "idle", y: 0, rotY: 0, scaleY: 1, scaleXZ: 1 };
  // 착지한 뒤 머무는 동안에도 bounce: 기쁨 동작이 이어지고 결과 글자는 아직 숨긴다
  if (t >= air + BOUNCE) return { phase: "bounce", y: 0, rotY: 0, scaleY: 1, scaleXZ: 1 };

  if (t >= air) {
    const u = t - air;
    const b = (LAND_SPEED + SPRING_DECAY * LAND_STRETCH) / SPRING_FREQ;
    const squash =
      Math.exp(-SPRING_DECAY * u) * (LAND_STRETCH * Math.cos(SPRING_FREQ * u) + b * Math.sin(SPRING_FREQ * u));
    const hop = clamp01((u - HOP_FROM) / HOP_SECONDS);
    return { phase: "bounce", y: HOP_Y * Math.sin(Math.PI * hop), rotY: 0, ...stretch(1 + squash) };
  }

  const size = START_SCALE + (1 - START_SCALE) * easeOutBack(clamp01(t / SPAWN));
  const rotY = Math.PI * 2 * style.spins * (1 - easeOutCubic(t / air));
  if (t < rise) {
    const p = t / rise;
    // 출발할 때 가장 길게 늘어났다가 꼭대기에서 원래 모양
    const y = START_Y + (style.apex - START_Y) * (1 - (1 - p) ** 2);
    return { phase: t < SPAWN ? "spawn" : "jump", y, rotY, ...stretch(1 + 0.12 * (1 - p), size) };
  }
  const p = (t - rise) / fall;
  return { phase: "jump", y: style.apex * (1 - p * p), rotY, ...stretch(1 + LAND_STRETCH * p, size) };
}

// 상자 열림 (뽑기 화면): 결과를 기다리는 동안 제자리에서 통통 튀다가, 캐릭터가 준비되면
// Rumble(작게 떨며 틈으로 빛이 샘) → Shake(점점 세게 흔들리며 뚜껑이 들썩) → Hop(웅크렸다 뛰어올라 착지)
// → 착지하는 순간 뚜껑이 펑 열림(살짝 부풂) → 캐릭터가 튀어나오며 상자는 작아져 받침대 속으로 사라진다
/** squash: 세로 비율(1보다 작으면 눌림, 부피는 같게) · crack: 뚜껑 틈과 속에서 새는 빛의 세기(0~1) */
export type ChestPose = { y: number; tilt: number; lid: number; scale: number; squash: number; crack: number };

const CHEST_POP_IN = 0.25;
const CHEST_BOB_HZ = 1.4;
const RUMBLE = { seconds: 0.6, cycles: 5, tilt: 0.03 };
// 흔들림이 끝날 때 기울기가 0이 되도록 정수 번 흔든다. 오른쪽으로 기울 때마다 뚜껑이 들썩(rattle, 라디안)
const SHAKE = { from: 0.85, seconds: 0.7, cycles: 4, tilt: 0.13, rattle: 0.22 };
const HOP = { from: SHAKE.from + SHAKE.seconds, crouch: 0.16, rise: 0.2, fall: 0.18, height: 0.2 };
const CHEST_LID_SECONDS = 0.18;
// 뚜껑이 뒤로 젖혀지는 각도(라디안, 음수면 앞쪽이 들린다)
const CHEST_LID_ANGLE = -1.9;
// 열기 시작하면 기다리던 흔들림이 이 시간 동안 잦아든다 (자세가 튀지 않게)
const CHEST_SETTLE = 0.15;

/** 뚜껑이 펑 열리는 때(초, 뛰어올랐다 착지하는 순간): 받침대 빛 · 번쩍임 · 조명을 이때 켠다 */
export const CHEST_LID_OPENS_AT = HOP.from + HOP.crouch + HOP.rise + HOP.fall;
/** 캐릭터 등장 연출을 이만큼 늦춰 뚜껑이 열린 뒤에 튀어나오게 한다 */
export const CHEST_REVEAL_DELAY = CHEST_LID_OPENS_AT + 0.1;
/** 상자 소리: 떨 때 달그락(rattle) · 흔들 때 덜컹(knock, 점점 세게) · 착지하며 뚜껑이 펑(pop). strength 0~1 */
export type ChestSound = "rattle" | "knock" | "pop";
export type ChestCue = { at: number; sound: ChestSound; strength: number };
// 기울었다 돌아와 바닥에 닿는 때(흔드는 반 바퀴마다)마다 소리가 난다
export const CHEST_CUES: readonly ChestCue[] = [
  ...Array.from({ length: RUMBLE.cycles * 2 - 1 }, (_, index) => {
    const p = (index + 1) / (RUMBLE.cycles * 2);
    return { at: RUMBLE.seconds * p, sound: "rattle" as const, strength: Math.sin(Math.PI * p) };
  }),
  ...Array.from({ length: SHAKE.cycles * 2 }, (_, index) => {
    const p = (index + 1) / (SHAKE.cycles * 2);
    return { at: SHAKE.from + SHAKE.seconds * p, sound: "knock" as const, strength: 0.4 + 0.6 * p };
  }),
  { at: CHEST_LID_OPENS_AT, sound: "pop", strength: 1 },
];
const CHEST_VANISH_FROM = CHEST_LID_OPENS_AT + 0.3;
const CHEST_VANISH = 0.3;
/** 상자가 다 사라지는 때(초) */
export const CHEST_OPEN_SECONDS = CHEST_VANISH_FROM + CHEST_VANISH;

function chestWaitPose(t: number): ChestPose {
  const scale = START_SCALE + (1 - START_SCALE) * easeOutBack(clamp01(t / CHEST_POP_IN));
  const phase = t * CHEST_BOB_HZ;
  const y = 0.04 * Math.abs(Math.sin(Math.PI * phase));
  return { y, tilt: 0.05 * Math.sin(Math.PI * 2 * phase), lid: 0, scale, squash: 1, crack: 0 };
}

function chestOpenPose(t: number): ChestPose {
  const rumble = clamp01(t / RUMBLE.seconds);
  const shake = clamp01((t - SHAKE.from) / SHAKE.seconds);
  const wave = Math.sin(Math.PI * 2 * SHAKE.cycles * shake);
  const tilt =
    RUMBLE.tilt * Math.sin(Math.PI * rumble) * Math.sin(Math.PI * 2 * RUMBLE.cycles * rumble) +
    SHAKE.tilt * shake * wave;
  const rattle = shake < 1 ? SHAKE.rattle * shake * Math.max(wave, 0) ** 3 : 0;

  // 웅크렸다 뛰어올라 떨어진다 (뛸 때 늘어나고 떨어질 때 조금 늘어난 채)
  const hop = t - HOP.from;
  const air = hop - HOP.crouch;
  let y = 0;
  let squash = 1;
  if (hop >= 0 && hop < HOP.crouch) squash = 1 - 0.14 * easeOutCubic(hop / HOP.crouch);
  else if (air >= 0 && air < HOP.rise) {
    const p = air / HOP.rise;
    y = HOP.height * (1 - (1 - p) ** 2);
    squash = 1 + 0.12 * (1 - p);
  } else if (air >= HOP.rise && air < HOP.rise + HOP.fall) {
    const p = (air - HOP.rise) / HOP.fall;
    y = HOP.height * (1 - p * p);
    squash = 1 + 0.06 * p;
  }
  // 착지하면 눌렸다 펴지며 뚜껑이 펑 열린다
  const opened = t - CHEST_LID_OPENS_AT;
  if (opened >= 0) squash = 1 - 0.14 * Math.exp(-9 * opened) * Math.cos(26 * opened);
  const lid = clamp01(opened / CHEST_LID_SECONDS);
  const vanish = clamp01((t - CHEST_VANISH_FROM) / CHEST_VANISH);
  // 틈 빛: 떨 때 옅게 → 흔들수록 짙게 → 웅크리면 가득, 열린 뒤에는 속이 빛나다 상자와 함께 사라진다
  const crack = Math.min(0.3 * rumble + 0.5 * shake + 0.2 * clamp01(hop / HOP.crouch), 1) * (1 - vanish);
  return {
    y: y - 0.25 * vanish ** 2,
    tilt,
    lid: opened >= 0 ? CHEST_LID_ANGLE * easeOutBack(lid) : -rattle,
    // 뚜껑이 열릴 때 바닥에 붙은 채 살짝 부풀어 (떠오르면 밑으로 속의 캐릭터가 비친다)
    scale: (1 + 0.1 * Math.sin(Math.PI * lid)) * (1 - vanish ** 2),
    squash,
    crack,
  };
}

/** 상자 자세. wait: 상자가 나타난 뒤 초, open: 열기 시작한 뒤 초(아직이면 null) */
export function chestPose(wait: number, open: number | null): ChestPose {
  const idle = chestWaitPose(wait);
  if (open === null) return idle;
  const pose = chestOpenPose(open);
  const settle = 1 - clamp01(open / CHEST_SETTLE);
  return { ...pose, y: pose.y + idle.y * settle, tilt: pose.tilt + idle.tilt * settle, scale: pose.scale * idle.scale };
}
