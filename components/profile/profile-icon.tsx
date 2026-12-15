import { cn } from "cn";
import type { ReactNode } from "react";
import { DEFAULT_PROFILE_ICON, type ProfileIconKey } from "@/lib/constants";

// 그림은 100×100 칸에 그리고 동그라미로 자른다. 테두리 색 · 굵기는 모든 아이콘이 같다
const INK = "#2B2F4A";
const LINE = { stroke: INK, strokeWidth: 3.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** 까만 눈 + 흰 반짝임 */
function Eye({ cx, cy, rx = 4.5, ry = 5.5, fill = INK }: { cx: number; cy: number; rx?: number; ry?: number; fill?: string }) {
  return (
    <>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={fill} />
      <circle cx={cx + rx * 0.36} cy={cy - ry * 0.4} r={rx * 0.38} fill="#fff" />
    </>
  );
}

/** 양쪽 볼 홍조(x는 왼쪽 볼, 오른쪽은 대칭) */
function Cheeks({ x, y, rx = 4, ry = 2.5 }: { x: number; y: number; rx?: number; ry?: number }) {
  return (
    <>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#FF8FAB" />
      <ellipse cx={100 - x} cy={y} rx={rx} ry={ry} fill="#FF8FAB" />
    </>
  );
}

function Mouth({ d }: { d: string }) {
  return <path d={d} fill="none" stroke={INK} strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" />;
}

const ART: Record<ProfileIconKey, ReactNode> = {
  "robot-blue": (
    <>
      <rect width="100" height="100" fill="#CFE6FF" />
      <g {...LINE}>
        <rect x="24" y="82" width="52" height="40" rx="14" fill="#5B8DEF" />
        <rect x="42" y="72" width="16" height="12" fill="#9AA8C7" />
        <line x1="50" y1="27" x2="50" y2="17" />
        <circle cx="50" cy="13" r="6" fill="#FF7A7A" />
        <rect x="13" y="45" width="11" height="20" rx="4" fill="#FFC857" />
        <rect x="76" y="45" width="11" height="20" rx="4" fill="#FFC857" />
        <rect x="20" y="26" width="60" height="50" rx="16" fill="#EEF3FA" />
        <circle cx="50" cy="93" r="4" fill="#FFC857" />
      </g>
      <rect x="28" y="35" width="44" height="31" rx="10" fill="#2B3A63" />
      <Cheeks x={33.5} y={59} rx={3.5} ry={2.2} />
      <Eye cx={40} cy={49} rx={5.5} ry={5.5} fill="#7DF3FF" />
      <Eye cx={60} cy={49} rx={5.5} ry={5.5} fill="#7DF3FF" />
      <path d="M45 57 Q50 61.5 55 57" fill="none" stroke="#7DF3FF" strokeWidth={2.6} strokeLinecap="round" />
    </>
  ),
  "robot-mint": (
    <>
      <rect width="100" height="100" fill="#FFE1EA" />
      <g {...LINE}>
        <rect x="26" y="80" width="48" height="40" rx="16" fill="#4CC9A6" />
        <line x1="36" y1="30" x2="29" y2="17" />
        <line x1="64" y1="30" x2="71" y2="17" />
        <circle cx="28" cy="14" r="5" fill="#FFD166" />
        <circle cx="72" cy="14" r="5" fill="#FFD166" />
        <circle cx="50" cy="52" r="30" fill="#7EE0C3" />
        <circle cx="20" cy="54" r="5" fill="#FFD166" />
        <circle cx="80" cy="54" r="5" fill="#FFD166" />
        <ellipse cx="50" cy="56" rx="21" ry="16" fill="#F7FFFC" />
      </g>
      <Eye cx={41} cy={54} ry={6} />
      <Eye cx={59} cy={54} ry={6} />
      <Cheeks x={35} y={62} rx={3.5} ry={2.2} />
      <Mouth d="M46.5 63 Q50 66.5 53.5 63" />
    </>
  ),
  "robot-yellow": (
    <>
      <rect width="100" height="100" fill="#E4DEFF" />
      <g {...LINE}>
        <rect x="24" y="82" width="52" height="40" rx="14" fill="#F2B632" />
        <rect x="43" y="72" width="14" height="12" fill="#B8B3C9" />
        <line x1="50" y1="25" x2="50" y2="14" />
        <ellipse cx="39" cy="12" rx="10" ry="4" fill="#FF7A7A" />
        <ellipse cx="61" cy="12" rx="10" ry="4" fill="#5BC0EB" />
        <circle cx="50" cy="12" r="3.5" fill="#FFD45C" />
        <rect x="18" y="24" width="64" height="52" rx="20" fill="#FFD45C" />
        <circle cx="37" cy="48" r="10" fill="#EDEAF5" />
        <circle cx="63" cy="48" r="10" fill="#EDEAF5" />
        <rect x="41" y="61" width="18" height="8" rx="4" fill="#FFF6D6" strokeWidth={2.5} />
      </g>
      <path d="M47 61 V69 M53 61 V69" stroke={INK} strokeWidth={2} />
      <Eye cx={37} cy={48} rx={5.5} ry={5.5} />
      <Eye cx={63} cy={48} rx={5.5} ry={5.5} />
      <Cheeks x={26} y={62} rx={3.5} ry={2.2} />
    </>
  ),
  "robot-purple": (
    <>
      <rect width="100" height="100" fill="#FFF0C4" />
      <g {...LINE}>
        <rect x="22" y="82" width="56" height="40" rx="16" fill="#8E7CF0" />
        <rect x="43" y="72" width="14" height="12" fill="#C9C2F2" />
        <path d="M50 27 Q50 17 58 14" fill="none" />
        <circle cx="60.5" cy="13.5" r="4.5" fill="#FFD166" />
        <circle cx="19" cy="52" r="9" fill="#6C5CE0" />
        <circle cx="81" cy="52" r="9" fill="#6C5CE0" />
        <rect x="22" y="26" width="56" height="50" rx="22" fill="#B3A6FF" />
      </g>
      <path
        d="M50 96 C46 92 42 89.5 44.5 87 C46.5 85 49 86.5 50 88 C51 86.5 53.5 85 55.5 87 C58 89.5 54 92 50 96 Z"
        fill="#FF7A9A"
        stroke={INK}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <rect x="29" y="40" width="42" height="18" rx="9" fill={INK} />
      <path d="M35 51 Q39 45 43 51 M57 51 Q61 45 65 51" fill="none" stroke="#FFE36E" strokeWidth={3} strokeLinecap="round" />
      <Cheeks x={32} y={64} rx={3.5} ry={2.2} />
      <Mouth d="M46 64 Q50 68 54 64" />
    </>
  ),
  cat: (
    <>
      <rect width="100" height="100" fill="#FFF0C4" />
      <g {...LINE}>
        <rect x="22" y="80" width="56" height="40" rx="18" fill="#FFA24C" />
        <path d="M22 44 L27 13 L48 30 Z" fill="#FFA24C" />
        <path d="M78 44 L73 13 L52 30 Z" fill="#FFA24C" />
      </g>
      <path d="M29 36 L30.5 22 L41 30 Z M71 36 L69.5 22 L59 30 Z" fill="#FFB8C6" />
      <ellipse cx="50" cy="56" rx="32" ry="26" fill="#FFA24C" {...LINE} />
      <path d="M44 33 L45 40 M50 32 V40 M56 33 L55 40" stroke="#D9772B" strokeWidth={3} strokeLinecap="round" />
      <ellipse cx="50" cy="65" rx="11" ry="8" fill="#FFF4E6" />
      <Cheeks x={31} y={63} />
      <Eye cx={38} cy={54} />
      <Eye cx={62} cy={54} />
      <path d="M47.5 61 L52.5 61 L50 64 Z" fill="#FF7A93" stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />
      <Mouth d="M44.5 66 Q47.2 69.5 50 66 Q52.8 69.5 55.5 66" />
      <path d="M10 58 L24 60 M10 66 L24 64 M90 58 L76 60 M90 66 L76 64" stroke={INK} strokeWidth={2} strokeLinecap="round" />
    </>
  ),
  penguin: (
    <>
      <rect width="100" height="100" fill="#E4DEFF" />
      <g {...LINE} stroke="#1F2640">
        <rect x="18" y="78" width="64" height="44" rx="22" fill="#34406A" />
        <path d="M44 27 Q48 6 55 27" fill="#34406A" />
        <ellipse cx="50" cy="52" rx="31" ry="29" fill="#34406A" />
      </g>
      <ellipse cx="50" cy="98" rx="17" ry="12" fill="#fff" />
      <ellipse cx="40.5" cy="57" rx="13" ry="15" fill="#fff" />
      <ellipse cx="59.5" cy="57" rx="13" ry="15" fill="#fff" />
      <Eye cx={41} cy={54} rx={4} ry={5} fill="#1F2640" />
      <Eye cx={59} cy={54} rx={4} ry={5} fill="#1F2640" />
      <Cheeks x={32} y={64} />
      <path
        d="M44.5 63.5 Q50 60.5 55.5 63.5 Q50 70 44.5 63.5 Z"
        fill="#FFB347"
        stroke="#1F2640"
        strokeWidth={2}
        strokeLinejoin="round"
      />
    </>
  ),
  bear: (
    <>
      <rect width="100" height="100" fill="#D8F3E6" />
      <g {...LINE}>
        <rect x="20" y="80" width="60" height="44" rx="20" fill="#A86B45" />
        <circle cx="26" cy="31" r="11" fill="#A86B45" />
        <circle cx="74" cy="31" r="11" fill="#A86B45" />
      </g>
      <circle cx="26" cy="31" r="5.5" fill="#E8B48F" />
      <circle cx="74" cy="31" r="5.5" fill="#E8B48F" />
      <ellipse cx="50" cy="56" rx="31" ry="27" fill="#A86B45" {...LINE} />
      <ellipse cx="50" cy="65" rx="13" ry="10" fill="#F1D3B5" />
      <Cheeks x={29} y={63} />
      <Eye cx={38} cy={52} rx={4} ry={5} />
      <Eye cx={62} cy={52} rx={4} ry={5} />
      <ellipse cx="50" cy="60" rx="4.5" ry="3.2" fill={INK} />
      <Mouth d="M50 63 V66 M45 66 Q47.5 69 50 66 Q52.5 69 55 66" />
    </>
  ),
  bunny: (
    <>
      <rect width="100" height="100" fill="#FFE1EA" />
      <g transform="rotate(-10 37 40)">
        <ellipse cx="37" cy="27" rx="8.5" ry="19" fill="#fff" {...LINE} />
        <ellipse cx="37" cy="29" rx="4" ry="13" fill="#FFB8C6" />
      </g>
      <g transform="rotate(10 63 40)">
        <ellipse cx="63" cy="27" rx="8.5" ry="19" fill="#fff" {...LINE} />
        <ellipse cx="63" cy="29" rx="4" ry="13" fill="#FFB8C6" />
      </g>
      <rect x="22" y="82" width="56" height="40" rx="18" fill="#fff" {...LINE} />
      <ellipse cx="50" cy="58" rx="29" ry="25" fill="#fff" {...LINE} />
      <Cheeks x={31} y={65} rx={4.5} ry={2.8} />
      <Eye cx={39} cy={56} rx={4} ry={5} />
      <Eye cx={61} cy={56} rx={4} ry={5} />
      <ellipse cx="50" cy="63" rx="3" ry="2.2" fill="#FF7A93" />
      <Mouth d="M50 65 V66.5 M46 66.5 Q48 69 50 66.5 Q52 69 54 66.5" />
    </>
  ),
  puppy: (
    <>
      <rect width="100" height="100" fill="#CFE6FF" />
      <rect x="22" y="82" width="56" height="40" rx="18" fill="#F3D7AE" {...LINE} />
      <ellipse cx="50" cy="55" rx="29" ry="27" fill="#F7E3C4" {...LINE} />
      <ellipse cx="62" cy="51" rx="8.5" ry="7.5" fill="#E8C08E" />
      <g {...LINE} fill="#A86B45">
        <ellipse cx="22" cy="48" rx="8" ry="16" transform="rotate(20 22 48)" />
        <ellipse cx="78" cy="48" rx="8" ry="16" transform="rotate(-20 78 48)" />
      </g>
      <ellipse cx="50" cy="65" rx="10" ry="7.5" fill="#FFF6E8" />
      <Cheeks x={34} y={64} />
      <Eye cx={40} cy={52} rx={4} ry={5} />
      <Eye cx={61} cy={52} rx={4} ry={5} />
      <path d="M47.5 67.5 Q50 74 52.5 67.5 Z" fill="#FF7A93" stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />
      <ellipse cx="50" cy="61" rx="4.5" ry="3.2" fill={INK} />
      <Mouth d="M50 64 V66.5 M45.5 66.5 Q47.8 69.5 50 66.5 Q52.2 69.5 54.5 66.5" />
    </>
  ),
  fox: (
    <>
      <rect width="100" height="100" fill="#E2F4D9" />
      <g {...LINE}>
        <rect x="22" y="82" width="56" height="40" rx="18" fill="#F2853B" />
        <path d="M20 44 L25 12 L46 28 Z" fill="#F2853B" />
        <path d="M80 44 L75 12 L54 28 Z" fill="#F2853B" />
      </g>
      <ellipse cx="50" cy="97" rx="12" ry="10" fill="#FFF8EE" />
      <path d="M28 35 L29.5 21 L39 28 Z M72 35 L70.5 21 L61 28 Z" fill="#FFF1E0" />
      <ellipse cx="50" cy="56" rx="32" ry="26" fill="#F2853B" />
      <path d="M24 62 Q36 56 50 66 Q64 56 76 62 Q70 80 50 82 Q30 80 24 62 Z" fill="#FFF8EE" />
      {/* 흰 볼 위로 얼굴 테두리를 다시 그린다 */}
      <ellipse cx="50" cy="56" rx="32" ry="26" fill="none" {...LINE} />
      <Cheeks x={30} y={67} />
      <Eye cx={38} cy={52} />
      <Eye cx={62} cy={52} />
      <ellipse cx="50" cy="64" rx="4" ry="3" fill={INK} />
      <Mouth d="M50 67 V69 M46 69 Q48 71.5 50 69 Q52 71.5 54 69" />
    </>
  ),
  panda: (
    <>
      <rect width="100" height="100" fill="#FFE4D6" />
      <g {...LINE}>
        <rect x="20" y="80" width="60" height="44" rx="20" fill="#2F3542" />
        <circle cx="25" cy="31" r="10" fill="#2F3542" />
        <circle cx="75" cy="31" r="10" fill="#2F3542" />
        <ellipse cx="50" cy="56" rx="31" ry="27" fill="#fff" />
      </g>
      <ellipse cx="38" cy="55" rx="7.5" ry="10" fill="#2F3542" transform="rotate(25 38 55)" />
      <ellipse cx="62" cy="55" rx="7.5" ry="10" fill="#2F3542" transform="rotate(-25 62 55)" />
      <circle cx="39" cy="53" r="3.6" fill="#fff" />
      <circle cx="61" cy="53" r="3.6" fill="#fff" />
      <circle cx="39.6" cy="53.6" r="2.2" fill={INK} />
      <circle cx="60.4" cy="53.6" r="2.2" fill={INK} />
      <Cheeks x={27} y={68} />
      <ellipse cx="50" cy="64" rx="4" ry="2.8" fill="#2F3542" />
      <Mouth d="M50 66.5 V68.5 M46 68.5 Q48 71 50 68.5 Q52 71 54 68.5" />
    </>
  ),
  frog: (
    <>
      <rect width="100" height="100" fill="#D9ECFF" />
      <g {...LINE}>
        <rect x="22" y="82" width="56" height="40" rx="18" fill="#5CC06A" />
        <circle cx="33" cy="33" r="13" fill="#7ED67F" />
        <circle cx="67" cy="33" r="13" fill="#7ED67F" />
        <ellipse cx="50" cy="60" rx="34" ry="23" fill="#7ED67F" />
      </g>
      <ellipse cx="50" cy="98" rx="14" ry="10" fill="#DFF5C9" />
      <circle cx="33" cy="32" r="8" fill="#fff" />
      <circle cx="67" cy="32" r="8" fill="#fff" />
      <Eye cx={34} cy={33} rx={4.5} ry={4.5} />
      <Eye cx={66} cy={33} rx={4.5} ry={4.5} />
      <Cheeks x={28} y={65} rx={5} ry={3} />
      <circle cx="46" cy="56" r="1.2" fill={INK} />
      <circle cx="54" cy="56" r="1.2" fill={INK} />
      <Mouth d="M36 66 Q50 76 64 66" />
    </>
  ),
};

/** 귀여운 2D 프로필 아이콘(동그라미). 모르는 키면 기본 아이콘. 크기는 className으로 */
export function ProfileIcon({ icon, className }: { icon: string | null | undefined; className?: string }) {
  const key = icon && Object.hasOwn(ART, icon) ? (icon as ProfileIconKey) : DEFAULT_PROFILE_ICON;
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={cn("shrink-0 [clip-path:circle(50%)]", className)}>
      {ART[key]}
    </svg>
  );
}
