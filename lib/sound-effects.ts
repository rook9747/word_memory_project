import { SOUND_VOLUME_RANGE } from "@/lib/constants";
import type { ChestSound } from "@/lib/reveal-timeline";

// 보물상자 효과음: 소리 파일 없이 Web Audio로 그때그때 만든다 (브라우저에서만 부른다)
export type SoundName = ChestSound | "fanfare";

// 전설 팡파르: 도 · 미 · 솔 · 높은 도를 차례로 (마지막 음은 도 · 미 · 솔 화음과 함께 길게)
const FANFARE = [523.25, 659.25, 783.99, 1046.5];
const FANFARE_STEP = 0.11;

let audio: AudioContext | null = null;
let noise: AudioBuffer | null = null;

/** 버튼을 누른 그 순간에 불러 브라우저의 자동 재생 막기를 푼다 (소리를 끈 상태여도 부담 없음) */
export function unlockSounds() {
  if (typeof window === "undefined" || typeof window.AudioContext === "undefined") return;
  audio ??= new window.AudioContext();
  if (audio.state === "suspended") audio.resume().catch(() => undefined);
}

function noiseBuffer(context: AudioContext) {
  if (!noise || noise.sampleRate !== context.sampleRate) {
    noise = context.createBuffer(1, Math.floor(context.sampleRate * 0.4), context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noise;
}

/** 빠르게 peak까지 커졌다가 length초 동안 사라지는 소리 크기 */
function envelope(context: AudioContext, at: number, peak: number, length: number) {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, at + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(context.destination);
  return gain;
}

/** 음 하나: from Hz에서 to Hz로 미끄러진다 */
function tone(
  context: AudioContext,
  { type, from, to = from, at, length, peak }: { type: OscillatorType; from: number; to?: number; at: number; length: number; peak: number },
) {
  const oscillator = context.createOscillator();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, at);
  if (to !== from) oscillator.frequency.exponentialRampToValueAtTime(to, at + length);
  oscillator.connect(envelope(context, at, peak, length));
  oscillator.start(at);
  oscillator.stop(at + length + 0.02);
}

/** 거른 잡음 한 번 (나무 부딪힘 · 펑) */
function burst(
  context: AudioContext,
  { filter, from, to = from, q = 1, at, length, peak }: { filter: BiquadFilterType; from: number; to?: number; q?: number; at: number; length: number; peak: number },
) {
  const source = context.createBufferSource();
  source.buffer = noiseBuffer(context);
  const node = context.createBiquadFilter();
  node.type = filter;
  node.Q.value = q;
  node.frequency.setValueAtTime(from, at);
  if (to !== from) node.frequency.exponentialRampToValueAtTime(to, at + length);
  source.connect(node).connect(envelope(context, at, peak, length));
  source.start(at);
  source.stop(at + length + 0.02);
}

/** 효과음 한 번. volume(%) 크기에서 strength(0~1)만큼 작게. 아직 소리를 낼 수 없으면(버튼을 누르기 전 등) 조용히 넘어간다 */
export function playSound(name: SoundName, { strength = 1, volume = SOUND_VOLUME_RANGE.initial }: { strength?: number; volume?: number } = {}) {
  const context = audio;
  if (!context || context.state !== "running") return;
  const at = context.currentTime + 0.01;
  const level = (Math.min(Math.max(volume, 0), 100) / 100) * Math.min(Math.max(strength, 0.05), 1);
  switch (name) {
    // 작게 떨 때: 가벼운 달그락
    case "rattle":
      burst(context, { filter: "bandpass", from: 2600, q: 4, at, length: 0.035, peak: 0.25 * level });
      break;
    // 세게 흔들 때: 나무 상자가 바닥에 덜컹
    case "knock":
      burst(context, { filter: "bandpass", from: 1100, q: 2.5, at, length: 0.06, peak: 0.5 * level });
      tone(context, { type: "sine", from: 150, to: 70, at, length: 0.09, peak: 0.6 * level });
      break;
    // 착지하며 뚜껑이 펑: 낮은 쿵 + 터지는 바람 + 올라가는 반짝 소리
    case "pop":
      tone(context, { type: "sine", from: 180, to: 45, at, length: 0.22, peak: 0.9 * level });
      burst(context, { filter: "lowpass", from: 4000, to: 300, at, length: 0.3, peak: 0.7 * level });
      tone(context, { type: "triangle", from: 600, to: 1800, at: at + 0.03, length: 0.2, peak: 0.18 * level });
      break;
    case "fanfare":
      FANFARE.forEach((frequency, index) => {
        const start = at + index * FANFARE_STEP;
        const length = index === FANFARE.length - 1 ? 0.8 : 0.16;
        tone(context, { type: "square", from: frequency, at: start, length, peak: 0.12 * level });
        tone(context, { type: "triangle", from: frequency, at: start, length, peak: 0.25 * level });
      });
      for (const frequency of FANFARE.slice(0, 3)) {
        const start = at + (FANFARE.length - 1) * FANFARE_STEP;
        tone(context, { type: "triangle", from: frequency, at: start, length: 0.8, peak: 0.12 * level });
      }
      break;
  }
}
