import { cn } from "cn";
import type { ReactNode } from "react";

const dots = (points: readonly (readonly [number, number, number])[], fill = "#FFFFFF") =>
  points.map(([cx, cy, r]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill={fill} />);

// 배경 그림(items.asset_key별)은 360×320 무대 기준. 넓은 배경 칸에서는 가운데 띠(y 50~270)만 보이므로 주요 그림을 그 안에 둔다
const SCENES: Record<string, ReactNode> = {
  "bg-sky": (
    <>
      <rect width="360" height="320" fill="#BAE6FD" />
      <circle cx="86" cy="92" r="30" fill="#FDE047" />
      <ellipse cx="252" cy="100" rx="50" ry="18" fill="#FFFFFF" />
      <ellipse cx="236" cy="86" rx="26" ry="16" fill="#FFFFFF" />
      <ellipse cx="100" cy="176" rx="34" ry="12" fill="#FFFFFF" opacity="0.8" />
      <path d="M0 258 Q120 236 240 254 T360 250 L360 320 L0 320 Z" fill="#E0F2FE" />
    </>
  ),
  "bg-sunset": (
    <>
      <rect width="360" height="320" fill="#FED7AA" />
      <circle cx="180" cy="145" r="56" fill="#FDBA74" />
      <circle cx="180" cy="145" r="38" fill="#FB923C" />
      <path d="M0 235 Q90 205 180 235 T360 235 L360 320 L0 320 Z" fill="#F97316" opacity="0.35" />
      <path d="M0 260 Q110 240 220 265 T360 255 L360 320 L0 320 Z" fill="#9A3412" opacity="0.25" />
    </>
  ),
  "bg-forest": (
    <>
      <rect width="360" height="320" fill="#DCFCE7" />
      <path d="M0 248 Q180 230 360 248 L360 320 L0 320 Z" fill="#10B981" opacity="0.3" />
      <polygon points="128,150 104,252 152,252" fill="#059669" opacity="0.6" />
      <polygon points="236,160 214,252 258,252" fill="#10B981" opacity="0.6" />
      <polygon points="72,92 26,252 118,252" fill="#10B981" />
      <polygon points="290,78 236,252 344,252" fill="#059669" />
    </>
  ),
  "bg-ocean": (
    <>
      <rect width="360" height="320" fill="#E0F2FE" />
      <ellipse cx="90" cy="92" rx="40" ry="14" fill="#FFFFFF" />
      <ellipse cx="282" cy="120" rx="30" ry="11" fill="#FFFFFF" />
      <path d="M0 176 Q45 162 90 176 T180 176 T270 176 T360 176 L360 320 L0 320 Z" fill="#0EA5E9" />
      <path d="M0 228 Q45 216 90 228 T180 228 T270 228 T360 228 L360 320 L0 320 Z" fill="#FFFFFF" opacity="0.2" />
    </>
  ),
  "bg-snow": (
    <>
      <rect width="360" height="320" fill="#E2E8F0" />
      {dots([
        [52, 78, 5],
        [128, 58, 4],
        [214, 84, 5],
        [306, 66, 4],
        [150, 112, 3],
        [84, 146, 4],
        [286, 150, 5],
        [250, 192, 3],
        [36, 206, 4],
        [330, 214, 4],
      ])}
      <path d="M0 250 Q180 212 360 250 L360 320 L0 320 Z" fill="#FFFFFF" />
    </>
  ),
  "bg-candy": (
    <>
      <rect width="360" height="320" fill="#FCE7F3" />
      <path d="M0 254 Q90 238 180 254 T360 250 L360 320 L0 320 Z" fill="#F472B6" opacity="0.25" />
      {dots([[176, 70, 8]], "#F472B6")}
      {dots(
        [
          [214, 96, 6],
          [140, 92, 5],
        ],
        "#34D399",
      )}
      <rect x="77" y="128" width="8" height="126" rx="4" fill="#FFFFFF" />
      <circle cx="81" cy="118" r="34" fill="#F472B6" />
      <circle cx="81" cy="118" r="16" fill="#FFFFFF" opacity="0.35" />
      <rect x="276" y="150" width="8" height="104" rx="4" fill="#FFFFFF" />
      <circle cx="280" cy="140" r="28" fill="#34D399" />
      <circle cx="280" cy="140" r="13" fill="#FFFFFF" opacity="0.35" />
    </>
  ),
  "bg-night": (
    <>
      <rect width="360" height="320" fill="#1E293B" />
      <circle cx="88" cy="94" r="26" fill="#FEF08A" />
      {dots([
        [176, 58, 2],
        [226, 70, 3],
        [320, 74, 2],
        [282, 112, 3],
        [140, 134, 2],
        [250, 160, 2],
        [40, 170, 3],
        [318, 196, 2],
      ])}
      <path d="M0 260 Q120 242 220 258 T360 254 L360 320 L0 320 Z" fill="#0F172A" opacity="0.5" />
    </>
  ),
  "bg-space": (
    <>
      <rect width="360" height="320" fill="#0F172A" />
      {dots([
        [40, 64, 2],
        [120, 90, 1.5],
        [196, 54, 2],
        [150, 150, 1.5],
        [330, 176, 2],
        [56, 132, 1.5],
        [250, 236, 2],
        [312, 262, 1.5],
      ])}
      <circle cx="78" cy="214" r="12" fill="#FBBF24" opacity="0.8" />
      <circle cx="272" cy="104" r="34" fill="#38BDF8" />
      <ellipse cx="272" cy="104" rx="60" ry="13" fill="none" stroke="#FBBF24" strokeWidth="5" />
    </>
  ),
};

/** 무대 · 배경 칸 공통 그림. assetKey가 null이거나 모르는 키면 기본 배경(연보라 바탕) */
export function BackgroundArt({ assetKey, className }: { assetKey: string | null; className?: string }) {
  const scene = assetKey ? SCENES[assetKey] : undefined;
  if (!scene) return <div className={cn("bg-primary-soft", className)} aria-hidden />;
  return (
    <svg viewBox="0 0 360 320" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      {scene}
    </svg>
  );
}
