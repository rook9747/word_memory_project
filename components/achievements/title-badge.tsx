import { cn } from "cn";
import type { CSSProperties } from "react";
import { TitleEmblem } from "@/components/achievements/title-emblem";
import { ACHIEVEMENTS } from "@/lib/constants";

/** 판 모양: skew 기울어진 판 · arrow 양 끝이 뾰족한 판 · rect 각진 판 · pill 둥근 판 */
type TitleShape = "skew" | "arrow" | "rect" | "pill";
/** 엠블럼 자리: right 오른쪽으로 튀어나옴 · left 왼쪽 끝에 걸침 · inside 판 안에 크게 잘림 · bolt 오른쪽으로 크게 뚫고 나옴 */
type EmblemPlace = "right" | "left" | "inside" | "bolt";

type TitleStyle = {
  shape: TitleShape;
  place: EmblemPlace;
  /** 1px 테두리 (색 또는 그라데이션) */
  frame: string;
  /** 판 배경 */
  plate: string;
  /** 글자색 또는 글자 그라데이션 */
  text: string;
  textShadow?: string;
  /** 빛이 지나가는 색 (특별한 칭호만) */
  shine?: string;
};

const ARROW_CLIP = "polygon(6px 0, calc(100% - 6px) 0, 100% 50%, calc(100% - 6px) 100%, 6px 100%, 0 50%)";

// 칭호마다 어울리는 판 색 · 모양 · 엠블럼 자리 (엠블럼 그림은 title-emblem.tsx)
const TITLE_STYLES: Record<string, TitleStyle> = {
  monthly_first: {
    shape: "skew",
    place: "right",
    frame: "linear-gradient(120deg,#f7e3a3,#a8823a 40%,#f2d58a 60%,#7d5f24)",
    plate: "linear-gradient(180deg,#26221a,#0e0d0b)",
    text: "linear-gradient(180deg,#fff4cf,#d9b25a)",
    shine: "rgba(255,236,170,0.35)",
  },
  review_2000: {
    shape: "arrow",
    place: "right",
    frame: "linear-gradient(90deg,#c9a45c,#f3e2b3,#c9a45c)",
    plate: "linear-gradient(180deg,#ffffff,#f1ece0)",
    text: "#2b2f45",
    shine: "rgba(255,255,255,0.95)",
  },
  legendary_character: {
    shape: "rect",
    place: "left",
    frame: "linear-gradient(110deg,#f9a8d4,#c4b5fd 35%,#67e8f9 65%,#fde68a)",
    plate: "linear-gradient(120deg,#7c3aed,#c026d3)",
    text: "#ffffff",
    textShadow: "0 1px 0 #581c87",
    shine: "rgba(255,255,255,0.45)",
  },
  daily_review_300: {
    shape: "rect",
    place: "inside",
    frame: "#166534",
    plate: "linear-gradient(180deg,#bef264,#84cc16)",
    text: "#14532d",
  },
  xp_top3: {
    shape: "skew",
    place: "right",
    frame: "linear-gradient(120deg,#f8fafc,#94a3b8 40%,#e2e8f0 60%,#64748b)",
    plate: "linear-gradient(180deg,#475569,#1e293b)",
    text: "#f1f5f9",
    shine: "rgba(255,255,255,0.55)",
  },
  monthly_top3: {
    shape: "skew",
    place: "left",
    frame: "linear-gradient(120deg,#fed7aa,#c2410c)",
    plate: "linear-gradient(180deg,#ea580c,#9a3412)",
    text: "#ffffff",
    textShadow: "0 1px 0 #7c2d12",
  },
  rich_3000: {
    shape: "rect",
    place: "inside",
    frame: "linear-gradient(120deg,#fde68a,#b45309 50%,#fcd34d)",
    plate: "linear-gradient(180deg,#047857,#064e3b)",
    text: "linear-gradient(180deg,#ecfdf5,#6ee7b7)",
    shine: "rgba(167,243,208,0.4)",
  },
  dancer_3: {
    shape: "skew",
    place: "right",
    frame: "linear-gradient(120deg,#f0abfc,#67e8f9)",
    plate: "linear-gradient(90deg,#c026d3,#7c3aed,#0891b2)",
    text: "#ffffff",
    shine: "rgba(255,255,255,0.55)",
  },
  streak_14: {
    shape: "rect",
    place: "left",
    frame: "#fb923c",
    plate: "linear-gradient(180deg,#fff7ed,#ffedd5)",
    text: "#9a3412",
  },
  cards_1000: {
    shape: "rect",
    place: "inside",
    frame: "#d4a373",
    plate: "linear-gradient(180deg,#1e3a8a,#172554)",
    text: "#fde68a",
  },
  deck_fans_3: {
    shape: "skew",
    place: "right",
    frame: "#f9a8d4",
    plate: "linear-gradient(120deg,#ec4899,#f43f5e)",
    text: "#ffffff",
  },
  test_perfect: {
    shape: "rect",
    place: "left",
    frame: "#10b981",
    plate: "#ecfdf5",
    text: "#065f46",
  },
  missions_30: {
    shape: "rect",
    place: "inside",
    frame: "#6366f1",
    plate: "#eef2ff",
    text: "#3730a3",
  },
  epic_character: {
    shape: "skew",
    place: "right",
    frame: "linear-gradient(120deg,#bef264,#15803d)",
    plate: "linear-gradient(180deg,#22c55e,#15803d)",
    text: "#ffffff",
    textShadow: "0 1px 0 #14532d",
  },
  reports_10: {
    shape: "rect",
    place: "left",
    frame: "#ef4444",
    plate: "#18181b",
    text: "#fca5a5",
  },
  night_owl: {
    shape: "pill",
    place: "left",
    frame: "linear-gradient(90deg,#a5b4fc,#6366f1)",
    plate: "linear-gradient(180deg,#312e81,#1e1b4b)",
    text: "#e0e7ff",
  },
  early_bird: {
    shape: "rect",
    place: "right",
    frame: "#fbbf24",
    plate: "linear-gradient(180deg,#fef3c7,#bae6fd)",
    text: "#92400e",
  },
  goldfish: {
    shape: "pill",
    place: "left",
    frame: "linear-gradient(90deg,#7dd3fc,#0284c7)",
    plate: "linear-gradient(180deg,#bae6fd,#38bdf8)",
    text: "#0c4a6e",
  },
  fast_match: {
    shape: "rect",
    place: "bolt",
    frame: "#a16207",
    plate: "repeating-linear-gradient(115deg,rgba(255,255,255,0.35) 0 2px,transparent 2px 10px),linear-gradient(180deg,#fde047,#facc15)",
    text: "#422006",
  },
  weekend: {
    shape: "rect",
    place: "inside",
    frame: "#94a3b8",
    plate: "#f1f5f9",
    text: "#334155",
  },
  box_50: {
    shape: "rect",
    place: "left",
    frame: "linear-gradient(120deg,#f0abfc,#c084fc)",
    plate: "linear-gradient(120deg,#a855f7,#db2777)",
    text: "#ffffff",
  },
  deck_sales_1000: {
    shape: "rect",
    place: "right",
    frame: "#a16207",
    plate: "linear-gradient(180deg,#334155,#1e293b)",
    text: "#fde68a",
  },
  decks_10: {
    shape: "rect",
    place: "inside",
    frame: "#60a5fa",
    plate: "#eff6ff",
    text: "#1e40af",
  },
  multitasker: {
    shape: "skew",
    place: "right",
    frame: "linear-gradient(120deg,#22d3ee,#a855f7)",
    plate: "linear-gradient(90deg,#06b6d4,#8b5cf6,#ec4899)",
    text: "#ffffff",
  },
  easy_100: {
    shape: "skew",
    place: "left",
    frame: "#f472b6",
    plate: "linear-gradient(120deg,#fde047,#f472b6)",
    text: "#831843",
  },
  cinderella: {
    shape: "arrow",
    place: "right",
    frame: "linear-gradient(90deg,#c4b5fd,#f5d0fe,#c4b5fd)",
    plate: "linear-gradient(180deg,#ede9fe,#ddd6fe)",
    text: "#4c1d95",
  },
  test_zero: {
    shape: "rect",
    place: "left",
    frame: "#fb7185",
    plate: "#fff1f2",
    text: "#be123c",
  },
  spell_perfect: {
    shape: "rect",
    place: "right",
    frame: "#2dd4bf",
    plate: "linear-gradient(180deg,#0f766e,#134e4a)",
    text: "#ccfbf1",
  },
  write_10_day: {
    shape: "rect",
    place: "inside",
    frame: "#d6b896",
    plate: "#f5e6d3",
    text: "#6b4f2c",
  },
  christmas: {
    shape: "rect",
    place: "left",
    frame: "#166534",
    plate: "linear-gradient(180deg,#dc2626,#991b1b)",
    text: "#fef2f2",
  },
  new_year: {
    shape: "rect",
    place: "right",
    frame: "#fbbf24",
    plate: "linear-gradient(180deg,#1e3a8a,#172554)",
    text: "#fde68a",
  },
  broke: {
    shape: "rect",
    place: "inside",
    frame: "#d4d4d8",
    plate: "#f4f4f5",
    text: "#52525b",
  },
  same_deck_5: {
    shape: "pill",
    place: "left",
    frame: "#38bdf8",
    plate: "linear-gradient(180deg,#075985,#0c4a6e)",
    text: "#e0f2fe",
  },
  reflex_50: {
    shape: "skew",
    place: "right",
    frame: "#a3e635",
    plate: "#1a2e05",
    text: "#d9f99d",
  },
  obsession: {
    shape: "rect",
    place: "inside",
    frame: "#be123c",
    plate: "linear-gradient(180deg,#881337,#4c0519)",
    text: "#ffe4e6",
  },
  monday_morning: {
    shape: "rect",
    place: "left",
    frame: "#b45309",
    plate: "#fdf2e9",
    text: "#78350f",
  },
  friday_night: {
    shape: "rect",
    place: "right",
    frame: "#e879f9",
    plate: "linear-gradient(180deg,#86198f,#581c87)",
    text: "#fae8ff",
  },
  slow_match: {
    shape: "pill",
    place: "left",
    frame: "#65a30d",
    plate: "#ecfccb",
    text: "#365314",
  },
  shopper_3: {
    shape: "rect",
    place: "inside",
    frame: "#f472b6",
    plate: "#fdf2f8",
    text: "#9d174d",
  },
  perfect_day: {
    shape: "rect",
    place: "right",
    frame: "#14b8a6",
    plate: "#f0fdfa",
    text: "#115e59",
  },
  reports_3_day: {
    shape: "rect",
    place: "left",
    frame: "#f97316",
    plate: "#fff7ed",
    text: "#c2410c",
  },
};

const FALLBACK_STYLE: TitleStyle = {
  shape: "rect",
  place: "right",
  frame: "var(--color-primary)",
  plate: "var(--color-primary-soft)",
  text: "var(--color-primary)",
};

const SHAPE_OUTER: Record<TitleShape, string> = {
  skew: "-skew-x-[14deg] rounded-[3px]",
  arrow: "",
  rect: "rounded-[4px]",
  pill: "rounded-full",
};
const SHAPE_INNER: Record<TitleShape, string> = {
  skew: "rounded-[2px]",
  arrow: "",
  rect: "rounded-[3px]",
  pill: "rounded-full",
};
// 엠블럼이 들어갈 자리만큼 글자 옆을 비운다
const TEXT_PADDING: Record<EmblemPlace, string> = {
  right: "pr-5 pl-2",
  left: "pr-2.5 pl-[17px]",
  inside: "pr-7 pl-2",
  bolt: "pr-6 pl-2",
};
const WRAP_SPACE: Record<EmblemPlace, string> = {
  right: "mr-2",
  left: "pl-[11px]",
  inside: "",
  bolt: "mr-4",
};
const EMBLEM_SHADOW = "drop-shadow-[0_1px_1.2px_rgba(0,0,0,0.3)]";

/** 칭호 이름 (없는 키면 null) */
export function titleLabel(titleKey: string | null | undefined): string | null {
  return (titleKey && ACHIEVEMENTS[titleKey]?.title) || null;
}

function textStyle(style: TitleStyle): CSSProperties {
  if (style.text.includes("gradient(")) {
    return { backgroundImage: style.text, backgroundClip: "text", WebkitBackgroundClip: "text", color: "transparent" };
  }
  return { color: style.text, textShadow: style.textShadow };
}

/** 닉네임 앞 칭호 판: 칭호 이름 + 궤도 엠블럼(판 밖으로 튀어나오거나 걸치거나 판 안에 잘림). 칭호가 없으면 그리지 않는다 */
export function TitleBadge({ titleKey, className }: { titleKey: string | null | undefined; className?: string }) {
  const label = titleLabel(titleKey);
  if (!titleKey || !label) return null;
  const style = TITLE_STYLES[titleKey] ?? FALLBACK_STYLE;
  const { shape, place } = style;
  const clip = shape === "arrow" ? { clipPath: ARROW_CLIP } : undefined;

  return (
    <span className={cn("relative inline-flex shrink-0 items-center align-middle", WRAP_SPACE[place], className)}>
      {place === "left" && (
        <TitleEmblem titleKey={titleKey} className={cn("absolute top-1/2 -left-px z-10 size-[25px] -translate-y-1/2", EMBLEM_SHADOW)} />
      )}
      <span className={cn("relative inline-flex p-px", SHAPE_OUTER[shape])} style={{ background: style.frame, ...clip }}>
        <span
          className={cn("relative flex h-[18px] items-center overflow-hidden", SHAPE_INNER[shape])}
          style={{ background: style.plate, ...clip }}
        >
          <span
            className={cn(
              "relative text-[11px] leading-none font-extrabold tracking-wide whitespace-nowrap",
              TEXT_PADDING[place],
              shape === "skew" && "skew-x-[14deg]",
            )}
            style={textStyle(style)}
          >
            {label}
          </span>
          {place === "inside" && (
            <TitleEmblem titleKey={titleKey} className="absolute top-1/2 -right-1 size-7 -translate-y-1/2 -rotate-[10deg]" />
          )}
          {style.shine && (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 -translate-x-full motion-safe:animate-title-shine motion-reduce:hidden"
              style={{ background: `linear-gradient(90deg, transparent, ${style.shine}, transparent)` }}
            />
          )}
        </span>
      </span>
      {place === "right" && (
        <TitleEmblem titleKey={titleKey} className={cn("absolute top-1/2 -right-2 z-10 size-[26px] -translate-y-1/2", EMBLEM_SHADOW)} />
      )}
      {place === "bolt" && (
        <TitleEmblem
          titleKey={titleKey}
          className={cn("absolute top-1/2 -right-3 z-10 size-[34px] -translate-y-[52%] -rotate-[10deg]", EMBLEM_SHADOW)}
        />
      )}
    </span>
  );
}
