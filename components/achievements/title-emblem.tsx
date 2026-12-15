"use client";

import { cn } from "cn";
import { useId, type ReactNode } from "react";

/** 궤도 엠블럼: 기울어진 궤도 고리 + 가운데 그림 + 작은 위성. 그림은 24×24 안에 직접 그린다 */
type EmblemSpec = {
  /** 그림 채우기 그라데이션 (밝은 → 어두운) */
  colors: [string, string, string];
  /** 그림 테두리 · 진한 선 */
  line: string;
  /** 궤도 고리 색 */
  orbit: string;
  /** 궤도 기울기 (도) */
  tilt: number;
  /** 위성 색 (없으면 궤도 색) */
  satellite?: string;
  glyph: (fill: string, line: string) => ReactNode;
};

const W = "#ffffff";

const EMBLEMS: Record<string, EmblemSpec> = {
  monthly_first: {
    colors: ["#fff4cf", "#e0b24f", "#9c7425"],
    line: "#5c4310",
    orbit: "#f2d58a",
    tilt: -18,
    glyph: (f, l) => (
      <>
        <path d="M5 16.2 6.3 8.6l3.4 3 2.3-5.4 2.3 5.4 3.4-3 1.3 7.6Z" fill={f} stroke={l} strokeWidth=".6" />
        <rect x="5.2" y="17" width="13.6" height="2.4" rx=".7" fill={f} stroke={l} strokeWidth=".6" />
        <circle cx="12" cy="12.8" r="1.3" fill="#fff8e1" />
      </>
    ),
  },
  review_2000: {
    colors: ["#fff7d6", "#e8c46a", "#b08a3e"],
    line: "#7a5a1e",
    orbit: "#e8c46a",
    tilt: -20,
    glyph: (f, l) => (
      <>
        <ellipse cx="12" cy="4.6" rx="5" ry="1.5" fill="none" stroke={l} strokeWidth="1.2" />
        <path d="M17.4 14.2a5.4 5.4 0 1 1-1.8-4.2" fill="none" stroke={f} strokeWidth="2.4" strokeLinecap="round" />
        <path d="m14.2 7.4 4.2 1.1-2 3.8z" fill={l} />
        <path d="m12 11.2 1.1 2.7-1.1 2.7-1.1-2.7z" fill={l} />
      </>
    ),
  },
  legendary_character: {
    colors: ["#fdf4ff", "#f0abfc", "#a855f7"],
    line: "#6b21a8",
    orbit: "#f5d0fe",
    tilt: -24,
    satellite: "#a5f3fc",
    glyph: (f, l) => (
      <>
        <path d="M12 3.2 13.7 10.3 20.8 12 13.7 13.7 12 20.8 10.3 13.7 3.2 12 10.3 10.3Z" fill={f} stroke={l} strokeWidth=".6" />
        <circle cx="12" cy="12" r="1.3" fill={W} />
      </>
    ),
  },
  daily_review_300: {
    colors: ["#fef08a", "#facc15", "#ca8a04"],
    line: "#14532d",
    orbit: "#14532d",
    tilt: -20,
    glyph: (f, l) => (
      <g transform="rotate(-40 12 12)">
        <rect x="5" y="8.6" width="14" height="6.8" rx="3.4" fill={f} stroke={l} strokeWidth=".7" />
        <path d="M12 8.6h3.6a3.4 3.4 0 0 1 0 6.8H12Z" fill={W} stroke={l} strokeWidth=".7" />
        <path d="M7.4 10.6h2.4" stroke={W} strokeWidth=".9" strokeLinecap="round" />
      </g>
    ),
  },
  xp_top3: {
    colors: ["#f8fafc", "#cbd5e1", "#64748b"],
    line: "#1e293b",
    orbit: "#e2e8f0",
    tilt: -16,
    glyph: (f, l) => (
      <>
        <path d="M9 10h6v10H9ZM3.6 14h5.4v6H3.6ZM15 16h5.4v4H15Z" fill={f} stroke={l} strokeWidth=".6" />
        <path d="m12 4.2.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z" fill="#fde68a" stroke={l} strokeWidth=".4" />
        <path d="M11.3 12.4 12 12v5" stroke={l} strokeWidth=".9" strokeLinecap="round" />
      </>
    ),
  },
  monthly_top3: {
    colors: ["#ffedd5", "#fdba74", "#ea580c"],
    line: "#7c2d12",
    orbit: "#fed7aa",
    tilt: -22,
    glyph: (f, l) => (
      <>
        <path d="M4.6 4.6 7.2 5l9.6 9.6-2.1 2.1L5 7.2Z" fill={f} stroke={l} strokeWidth=".6" />
        <path d="M19.4 4.6 16.8 5l-9.6 9.6 2.1 2.1L19 7.2Z" fill={f} stroke={l} strokeWidth=".6" />
        <path d="m13.6 19.2 5.6-5.6M10.4 19.2l-5.6-5.6" stroke={l} strokeWidth="1.7" strokeLinecap="round" />
      </>
    ),
  },
  rich_3000: {
    colors: ["#d1fae5", "#34d399", "#047857"],
    line: "#064e3b",
    orbit: "#fcd34d",
    tilt: -18,
    satellite: "#fcd34d",
    glyph: (f, l) => (
      <>
        <path d="M5.2 9.2 8.4 4.8h7.2l3.2 4.4L12 20.4Z" fill={f} stroke={l} strokeWidth=".6" />
        <path
          d="M5.2 9.2h13.6M8.4 4.8 10.2 9.2 12 20.4 13.8 9.2l1.8-4.4M10.2 9.2 12 4.8l1.8 4.4"
          fill="none"
          stroke={l}
          strokeWidth=".45"
          opacity=".7"
        />
        <path d="M8.8 6.4 7.6 8.2" stroke={W} strokeWidth=".8" strokeLinecap="round" />
      </>
    ),
  },
  dancer_3: {
    colors: ["#f5f3ff", "#c4b5fd", "#7c3aed"],
    line: "#2e1065",
    orbit: "#f0abfc",
    tilt: -20,
    satellite: "#67e8f9",
    glyph: (f, l) => (
      <>
        <path d="M12 2.8v3.6" stroke={l} strokeWidth=".8" />
        <circle cx="12" cy="13" r="6.6" fill={f} stroke={l} strokeWidth=".6" />
        <path
          d="M5.6 11h12.8M5.6 15h12.8M12 6.4v13.2M9 7.2c-1.4 3.6-1.4 8 0 11.6M15 7.2c1.4 3.6 1.4 8 0 11.6"
          fill="none"
          stroke={l}
          strokeWidth=".45"
          opacity=".6"
        />
        <rect x="8.4" y="8.4" width="2" height="2" fill={W} />
      </>
    ),
  },
  streak_14: {
    colors: ["#fef3c7", "#fb923c", "#dc2626"],
    line: "#7c2d12",
    orbit: "#fdba74",
    tilt: -22,
    glyph: (f, l) => (
      <>
        <path
          d="M12 2.8c1 3.6 5.2 5.4 5.2 10a5.2 5.2 0 0 1-10.4 0c0-2.5 1.4-4 2.5-4.8.2 1.7 1 2.7 2 2.9-.4-2.6-.2-5.6.7-8.1Z"
          fill={f}
          stroke={l}
          strokeWidth=".6"
        />
        <path d="M12 12.4c1.2 1.4 2 2.4 2 3.6a2 2 0 0 1-4 0c0-1.2.8-2.2 2-3.6Z" fill="#fef9c3" />
      </>
    ),
  },
  cards_1000: {
    colors: ["#fef3c7", "#e6c088", "#b07c3c"],
    line: "#172554",
    orbit: "#fde68a",
    tilt: -16,
    glyph: (f, l) => (
      <>
        <path
          d="M12 7.2C10 5.8 7.2 5.4 4.5 5.8v11.6c2.7-.4 5.5 0 7.5 1.4 2-1.4 4.8-1.8 7.5-1.4V5.8c-2.7-.4-5.5 0-7.5 1.4Z"
          fill={f}
          stroke={l}
          strokeWidth=".6"
        />
        <path d="M12 7.2v11.6M6.4 9h3.6M6.4 11.4h3.6M14 9h3.6M14 11.4h3.6" stroke={l} strokeWidth=".6" />
      </>
    ),
  },
  deck_fans_3: {
    colors: ["#fce7f3", "#f472b6", "#e11d48"],
    line: "#881337",
    orbit: "#fbcfe8",
    tilt: -20,
    glyph: (f, l) => (
      <>
        <path d="M12 20s-7.2-4.4-7.2-9.8A4.1 4.1 0 0 1 12 7.8a4.1 4.1 0 0 1 7.2 2.4C19.2 15.6 12 20 12 20Z" fill={f} stroke={l} strokeWidth=".6" />
        <path d="M7.6 9.8a2 2 0 0 1 1.8-1.2" stroke={W} strokeWidth=".9" strokeLinecap="round" />
      </>
    ),
  },
  test_perfect: {
    colors: ["#d1fae5", "#34d399", "#059669"],
    line: "#065f46",
    orbit: "#6ee7b7",
    tilt: -20,
    glyph: (f, l) => (
      <>
        <path
          d="m12 4 1.8 1.4 2.3-.2.8 2.1 2 1.2-.6 2.2.6 2.2-2 1.2-.8 2.1-2.3-.2L12 20l-1.8-1.4-2.3.2-.8-2.1-2-1.2.6-2.2-.6-2.2 2-1.2.8-2.1 2.3.2Z"
          fill={f}
          stroke={l}
          strokeWidth=".6"
        />
        <path d="m8.8 12.2 2.2 2.2 4.2-4.4" fill="none" stroke={W} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  missions_30: {
    colors: ["#e0e7ff", "#818cf8", "#4f46e5"],
    line: "#312e81",
    orbit: "#a5b4fc",
    tilt: -18,
    glyph: (f, l) => (
      <>
        <circle cx="11" cy="13" r="7" fill={f} stroke={l} strokeWidth=".6" />
        <circle cx="11" cy="13" r="4.4" fill={W} />
        <circle cx="11" cy="13" r="2" fill={l} />
        <path d="m11 13 8-8" stroke={l} strokeWidth="1.1" strokeLinecap="round" />
        <path d="m17.2 3.6 1.8 2-2 .1Zm2.6 2.6-2-.1.1 2.1Z" fill="#f43f5e" />
      </>
    ),
  },
  epic_character: {
    colors: ["#dcfce7", "#4ade80", "#15803d"],
    line: "#14532d",
    orbit: "#fef08a",
    tilt: -22,
    satellite: "#fef08a",
    glyph: (f, l) => (
      <>
        <path d="M12 12q1.8 5 5.6 7.6" fill="none" stroke={l} strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="12" cy="8.4" r="3.4" fill={f} stroke={l} strokeWidth=".6" />
        <circle cx="15.6" cy="12" r="3.4" fill={f} stroke={l} strokeWidth=".6" />
        <circle cx="12" cy="15.6" r="3.4" fill={f} stroke={l} strokeWidth=".6" />
        <circle cx="8.4" cy="12" r="3.4" fill={f} stroke={l} strokeWidth=".6" />
        <circle cx="12" cy="12" r="1.4" fill="#fef08a" />
      </>
    ),
  },
  reports_10: {
    colors: ["#fee2e2", "#f87171", "#dc2626"],
    line: "#450a0a",
    orbit: "#fca5a5",
    tilt: -18,
    glyph: (f, l) => (
      <>
        <path d="M4.4 10v4h2.8l9 4.6V5.4l-9 4.6Z" fill={f} stroke={l} strokeWidth=".6" />
        <path d="m7.4 14 1 4.2h2.2l-.9-3.8" fill={f} stroke={l} strokeWidth=".6" />
        <path d="M18.4 9a4 4 0 0 1 0 6M20.2 7.2a6.4 6.4 0 0 1 0 9.6" fill="none" stroke="#fca5a5" strokeWidth="1" strokeLinecap="round" />
      </>
    ),
  },
  night_owl: {
    colors: ["#fef9c3", "#fde047", "#eab308"],
    line: "#854d0e",
    orbit: "#c7d2fe",
    tilt: -28,
    satellite: W,
    glyph: (f, l) => (
      <>
        <path d="M14.8 3.6a8.6 8.6 0 1 0 5.6 13.6A7 7 0 1 1 14.8 3.6Z" fill={f} stroke={l} strokeWidth=".5" />
        <circle cx="10" cy="14.6" r="1.1" fill="#fde68a" opacity=".8" />
      </>
    ),
  },
  early_bird: {
    colors: ["#fef9c3", "#fbbf24", "#f97316"],
    line: "#9a3412",
    orbit: "#7dd3fc",
    tilt: -16,
    glyph: (f, l) => (
      <>
        <path d="M6.4 16a5.6 5.6 0 0 1 11.2 0Z" fill={f} stroke={l} strokeWidth=".6" />
        <path d="M12 7.4v2M6.4 9.6l1.4 1.4M17.6 9.6l-1.4 1.4M3.8 14h1.8M18.4 14h1.8" stroke={l} strokeWidth="1.1" strokeLinecap="round" />
        <path d="M3.4 17.6h17.2" stroke="#0369a1" strokeWidth="1.3" strokeLinecap="round" />
      </>
    ),
  },
  goldfish: {
    colors: ["#fed7aa", "#fb923c", "#ea580c"],
    line: "#9a3412",
    orbit: "#e0f2fe",
    tilt: -20,
    satellite: "#e0f2fe",
    glyph: (f, l) => (
      <>
        <path d="M3.6 12c2.6-4.6 8.6-5.6 12.2-1.6L20.6 7v10l-4.8-3.4C12.2 17.6 6.2 16.6 3.6 12Z" fill={f} stroke={l} strokeWidth=".5" />
        <path d="M10 8.4c1.4.4 2.4 1.6 2.6 3.2" fill="none" stroke="#fff7ed" strokeWidth=".8" strokeLinecap="round" />
        <circle cx="7.2" cy="11.2" r="1.1" fill="#1c1917" />
        <circle cx="7.5" cy="10.9" r=".35" fill={W} />
      </>
    ),
  },
  fast_match: {
    colors: ["#374151", "#1f2937", "#111827"],
    line: "#111827",
    orbit: "#1f2937",
    tilt: -22,
    glyph: (f) => (
      <>
        <path d="M14.4 1.2 5.6 13.6h5.6L9.6 22.8l9-12.8h-5.6Z" fill={f} />
        <path d="M13.2 4.6 9.2 10.6h2.4" fill="none" stroke="#fde047" strokeWidth=".9" strokeLinecap="round" />
        <path d="M2.2 5.4 4.6 6.6M1.4 9.2l2.6.2M20.6 17.6l2 1.6" stroke="#1f2937" strokeWidth="1" strokeLinecap="round" />
      </>
    ),
  },
  weekend: {
    colors: ["#f1f5f9", "#cbd5e1", "#94a3b8"],
    line: "#334155",
    orbit: "#94a3b8",
    tilt: -18,
    glyph: (f, l) => (
      <>
        <rect x="5" y="6.4" width="14" height="12.8" rx="2" fill={f} stroke={l} strokeWidth=".6" />
        <path d="M5 9.6h14" stroke={l} strokeWidth=".8" />
        <path d="M9 4.6v3.2M15 4.6v3.2" stroke={l} strokeWidth="1.2" strokeLinecap="round" />
        <path d="m9.8 11.8 4.4 4.4m0-4.4-4.4 4.4" stroke="#e11d48" strokeWidth="1.5" strokeLinecap="round" />
      </>
    ),
  },
  box_50: {
    colors: ["#fdf4ff", "#e879f9", "#a21caf"],
    line: "#4a044e",
    orbit: "#f9a8d4",
    tilt: -20,
    satellite: "#fde68a",
    glyph: (f, l) => (
      <>
        <rect x="5.6" y="11" width="12.8" height="8.4" rx="1" fill={f} stroke={l} strokeWidth=".6" />
        <rect x="4.6" y="8" width="14.8" height="3.4" rx="1" fill={f} stroke={l} strokeWidth=".6" />
        <path d="M11 8h2v11.4h-2Z" fill="#fde68a" />
        <path d="M12 8c-1.5-3-4.6-3-4.1-.8.3 1 2.6.8 4.1.8Zm0 0c1.5-3 4.6-3 4.1-.8-.3 1-2.6.8-4.1.8Z" fill="#fde68a" stroke={l} strokeWidth=".5" />
      </>
    ),
  },
  deck_sales_1000: {
    colors: ["#fef3c7", "#d4a24c", "#92400e"],
    line: "#451a03",
    orbit: "#fde68a",
    tilt: -16,
    satellite: "#fcd34d",
    glyph: (f, l) => (
      <>
        <path d="M9.4 8.6V7.1a1.3 1.3 0 0 1 1.3-1.3h2.6a1.3 1.3 0 0 1 1.3 1.3v1.5" fill="none" stroke={l} strokeWidth="1.2" />
        <rect x="4.4" y="8.6" width="15.2" height="10.2" rx="1.6" fill={f} stroke={l} strokeWidth=".6" />
        <path d="M4.4 12.6h15.2" stroke={l} strokeWidth=".6" />
        <rect x="10.9" y="11.6" width="2.2" height="2" rx=".4" fill="#fde68a" stroke={l} strokeWidth=".4" />
      </>
    ),
  },
  decks_10: {
    colors: ["#dbeafe", "#60a5fa", "#2563eb"],
    line: "#1e3a8a",
    orbit: "#93c5fd",
    tilt: -18,
    glyph: (f, l) => (
      <>
        <rect x="7" y="5" width="10" height="13.4" rx="1.6" transform="rotate(-14 12 12)" fill="#bfdbfe" stroke={l} strokeWidth=".5" />
        <rect x="7" y="5" width="10" height="13.4" rx="1.6" transform="rotate(-4 12 12)" fill="#93c5fd" stroke={l} strokeWidth=".5" />
        <rect x="7" y="5.4" width="10" height="13.4" rx="1.6" transform="rotate(8 12 12)" fill={f} stroke={l} strokeWidth=".6" />
        <path d="m12.4 9.6.8 1.7 1.8.2-1.3 1.2.3 1.8-1.6-.9-1.6.9.4-1.8-1.3-1.2 1.8-.2z" fill={W} />
      </>
    ),
  },
  multitasker: {
    colors: ["#ffffff", "#e0e7ff", "#a5b4fc"],
    line: "#4c1d95",
    orbit: "#ffffff",
    tilt: -20,
    satellite: "#fde047",
    glyph: (f, l) => (
      <>
        <circle cx="6.6" cy="9" r="2.6" fill="#f472b6" stroke={l} strokeWidth=".5" />
        <circle cx="12" cy="14.6" r="3" fill="#22d3ee" stroke={l} strokeWidth=".5" />
        <circle cx="17" cy="8.4" r="2.4" fill={f} stroke={l} strokeWidth=".5" />
        <path d="M8.8 7.6c1-1.4 3.4-2.4 6-1.6M9 11.6c.6 1 1 1.4 1.4 1.7" fill="none" stroke={W} strokeWidth=".8" strokeLinecap="round" strokeDasharray="1 1.2" />
      </>
    ),
  },
  easy_100: {
    colors: ["#3f3f46", "#18181b", "#09090b"],
    line: "#09090b",
    orbit: "#18181b",
    tilt: -14,
    satellite: "#fde047",
    glyph: (f, l) => (
      <>
        <path d="M3.4 9.6h17.2" stroke={l} strokeWidth="1.2" strokeLinecap="round" />
        <path d="M4.2 10h6.6l-.6 3.4a2.6 2.6 0 0 1-2.6 2.1h-.6a2.6 2.6 0 0 1-2.6-2.1Z" fill={f} />
        <path d="M13.2 10h6.6l-.6 3.4a2.6 2.6 0 0 1-2.6 2.1H16a2.6 2.6 0 0 1-2.6-2.1Z" fill={f} />
        <path d="M5.6 11.2 7 12.6M14.6 11.2l1.4 1.4" stroke="#f9a8d4" strokeWidth=".8" strokeLinecap="round" />
      </>
    ),
  },
  cinderella: {
    colors: ["#faf5ff", "#ddd6fe", "#a78bfa"],
    line: "#6d28d9",
    orbit: "#a78bfa",
    tilt: -24,
    satellite: "#f0abfc",
    glyph: (f, l) => (
      <>
        <circle cx="12" cy="12" r="7" fill={f} stroke={l} strokeWidth="1" />
        <path d="M12 6.4v1.3M12 16.3v1.3M6.4 12h1.3M16.3 12h1.3" stroke={l} strokeWidth=".8" strokeLinecap="round" />
        <path d="M12 12V7.8M12 12l.2-3.2" stroke="#4c1d95" strokeWidth="1.1" strokeLinecap="round" />
        <circle cx="12" cy="12" r=".9" fill="#4c1d95" />
      </>
    ),
  },
  test_zero: {
    colors: ["#fef9c3", "#fde047", "#f59e0b"],
    line: "#9f1239",
    orbit: "#fda4af",
    tilt: -20,
    satellite: "#fb7185",
    glyph: (f, l) => (
      <>
        <path
          d="M12 3.8a5.8 5.8 0 0 0-3.5 10.4c.7.6 1 1.3 1 2.1h5c0-.8.3-1.5 1-2.1A5.8 5.8 0 0 0 12 3.8Z"
          fill={f}
          stroke={l}
          strokeWidth=".6"
        />
        <path d="M9.8 17.2h4.4v1.4H9.8Zm.6 2h3.2v1.2h-3.2Z" fill={l} />
        <path d="m10.4 11.4 1.6 1.8 1.6-1.8" fill="none" stroke={l} strokeWidth=".8" strokeLinecap="round" />
        <path d="M9.4 7.4a3 3 0 0 1 1.8-1" stroke={W} strokeWidth=".9" strokeLinecap="round" />
      </>
    ),
  },
  spell_perfect: {
    colors: ["#ccfbf1", "#5eead4", "#14b8a6"],
    line: "#134e4a",
    orbit: "#99f6e4",
    tilt: -20,
    glyph: (f, l) => (
      <path
        d="M10 17.5a2.5 2.5 0 1 1-1-2V5.6l9-1.8v11.7a2.5 2.5 0 1 1-1-2V7.3l-7 1.4Z"
        fill={f}
        stroke={l}
        strokeWidth=".6"
      />
    ),
  },
  write_10_day: {
    colors: ["#fef3c7", "#fbbf24", "#d97706"],
    line: "#6b4f2c",
    orbit: "#c2a37f",
    tilt: -18,
    glyph: (f, l) => (
      <g transform="rotate(40 12 12)">
        <rect x="9.8" y="3" width="4.4" height="13" rx=".6" fill={f} stroke={l} strokeWidth=".6" />
        <rect x="9.8" y="3" width="4.4" height="2.6" rx=".6" fill="#f9a8d4" stroke={l} strokeWidth=".6" />
        <path d="M9.8 16h4.4L12 20.6Z" fill="#f5e6d3" stroke={l} strokeWidth=".6" />
        <path d="M11.3 19.2 12 20.6l.7-1.4Z" fill={l} />
      </g>
    ),
  },
  christmas: {
    colors: ["#bbf7d0", "#22c55e", "#15803d"],
    line: "#14532d",
    orbit: "#fde68a",
    tilt: -18,
    satellite: "#fde68a",
    glyph: (f, l) => (
      <>
        <path d="M12 5 7.6 10.6h2.4L6.6 15h2.6l-3.4 4.2h12.4L14.8 15h2.6L14 10.6h2.4Z" fill={f} stroke={l} strokeWidth=".6" />
        <rect x="10.9" y="19.2" width="2.2" height="2" fill="#92400e" />
        <path d="m12 1.8.7 1.5 1.6.2-1.2 1.1.3 1.6-1.4-.8-1.4.8.3-1.6-1.2-1.1 1.6-.2z" fill="#fde047" stroke="#a16207" strokeWidth=".3" />
        <circle cx="10" cy="13" r=".8" fill="#ef4444" />
        <circle cx="14.2" cy="16.6" r=".8" fill="#fde047" />
      </>
    ),
  },
  new_year: {
    colors: ["#fef9c3", "#fcd34d", "#f59e0b"],
    line: "#92400e",
    orbit: "#93c5fd",
    tilt: -18,
    satellite: "#f472b6",
    glyph: (f) => (
      <>
        <path
          d="M12 12V4.2M12 12l5.5-5.5M12 12h7.8M12 12l5.5 5.5M12 12v7.8M12 12l-5.5 5.5M12 12H4.2M12 12 6.5 6.5"
          stroke={f}
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <g fill="#f472b6">
          <circle cx="12" cy="3.4" r="1" />
          <circle cx="20.6" cy="12" r="1" />
          <circle cx="12" cy="20.6" r="1" />
          <circle cx="3.4" cy="12" r="1" />
        </g>
        <circle cx="12" cy="12" r="1.8" fill={W} />
      </>
    ),
  },
  broke: {
    colors: ["#f4f4f5", "#d4d4d8", "#a1a1aa"],
    line: "#52525b",
    orbit: "#a1a1aa",
    tilt: -18,
    glyph: (f, l) => (
      <>
        <circle cx="12" cy="12" r="7.2" fill={f} stroke={l} strokeWidth=".6" />
        <circle cx="12" cy="12" r="5" fill="none" stroke={l} strokeWidth=".5" opacity=".6" />
        <path d="m12.6 4.8-1.8 3.6 2 2.2-2.2 2.8 1.6 2.4-1 3.4" fill="none" stroke="#f4f4f5" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="m12.6 4.8-1.8 3.6 2 2.2-2.2 2.8 1.6 2.4-1 3.4" fill="none" stroke={l} strokeWidth=".5" strokeLinejoin="round" />
      </>
    ),
  },
  same_deck_5: {
    colors: ["#e0f2fe", "#38bdf8", "#0284c7"],
    line: "#082f49",
    orbit: "#7dd3fc",
    tilt: -22,
    glyph: (f, l) => (
      <>
        <path d="M12 3.4c3 4 5.8 7.2 5.8 10.4a5.8 5.8 0 0 1-11.6 0C6.2 10.6 9 7.4 12 3.4Z" fill={f} stroke={l} strokeWidth=".6" />
        <path d="M9.2 14a2.8 2.8 0 0 0 1.8 2.6" fill="none" stroke={W} strokeWidth="1" strokeLinecap="round" />
      </>
    ),
  },
  reflex_50: {
    colors: ["#ecfccb", "#a3e635", "#65a30d"],
    line: "#1a2e05",
    orbit: "#d9f99d",
    tilt: -18,
    glyph: (f, l) => (
      <>
        <path d="M4.4 16a7.6 7.6 0 0 1 15.2 0Z" fill={f} stroke={l} strokeWidth=".6" />
        <path d="M6.8 12.4l1 .7M12 8.6v1.2M17.2 12.4l-1 .7" stroke={l} strokeWidth=".8" strokeLinecap="round" />
        <path d="m12 16 4.6-5.2" stroke="#dc2626" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="12" cy="16" r="1.4" fill={l} />
      </>
    ),
  },
  obsession: {
    colors: ["#ffe4e6", "#fb7185", "#e11d48"],
    line: "#4c0519",
    orbit: "#fda4af",
    tilt: -16,
    glyph: (f, l) => (
      <>
        <path d="M3.4 12c2-3.9 5-5.7 8.6-5.7s6.6 1.8 8.6 5.7c-2 3.9-5 5.7-8.6 5.7S5.4 15.9 3.4 12Z" fill={W} stroke={l} strokeWidth=".7" />
        <circle cx="12" cy="12" r="3.6" fill={f} stroke={l} strokeWidth=".5" />
        <circle cx="12" cy="12" r="1.6" fill={l} />
        <circle cx="13" cy="11" r=".6" fill={W} />
      </>
    ),
  },
  monday_morning: {
    colors: ["#fef3c7", "#d97706", "#92400e"],
    line: "#451a03",
    orbit: "#fdba74",
    tilt: -18,
    glyph: (f, l) => (
      <>
        <path d="M5.4 9.4h10.2v5a4.2 4.2 0 0 1-4.2 4.2H9.6a4.2 4.2 0 0 1-4.2-4.2Z" fill={f} stroke={l} strokeWidth=".6" />
        <path d="M15.6 11h1.2a2 2 0 0 1 0 4h-1.2M3.8 19.8h13.4" fill="none" stroke={l} strokeWidth="1" strokeLinecap="round" />
        <path d="M8.4 4.2c-.8 1 .8 1.8 0 2.9M11.6 4.2c-.8 1 .8 1.8 0 2.9" fill="none" stroke={l} strokeWidth=".9" strokeLinecap="round" />
      </>
    ),
  },
  friday_night: {
    colors: ["#fdf4ff", "#f0abfc", "#c026d3"],
    line: "#4a044e",
    orbit: "#f5d0fe",
    tilt: -22,
    satellite: "#fde68a",
    glyph: (f, l) => (
      <>
        <path d="M4.6 5.4h14.8L12 12.8Z" fill={f} stroke={l} strokeWidth=".6" />
        <path d="M12 12.8v6M8.6 19.2h6.8" stroke={l} strokeWidth="1.1" strokeLinecap="round" />
        <path d="m15.6 3 -2 5.4" stroke={l} strokeWidth=".7" />
        <circle cx="13.8" cy="7.6" r="1.4" fill="#84cc16" stroke={l} strokeWidth=".4" />
      </>
    ),
  },
  slow_match: {
    colors: ["#d9f99d", "#84cc16", "#4d7c0f"],
    line: "#1a2e05",
    orbit: "#bef264",
    tilt: -14,
    glyph: (f, l) => (
      <>
        <path d="M5 16.6h1.8l-.4 1.8H4.8ZM15.4 16.6h1.8l-.4 1.8h-1.6Z" fill="#65a30d" stroke={l} strokeWidth=".4" />
        <circle cx="19.4" cy="13.6" r="1.9" fill="#a3e635" stroke={l} strokeWidth=".5" />
        <path d="M4 16.6a7 7 0 0 1 14 0Z" fill={f} stroke={l} strokeWidth=".6" />
        <path d="M8.4 10.8 11 13.4 13.6 10.8M11 13.4v3.2M6.4 14.6h9.2" fill="none" stroke={l} strokeWidth=".5" opacity=".7" />
        <circle cx="20" cy="13.2" r=".4" fill={l} />
      </>
    ),
  },
  shopper_3: {
    colors: ["#fce7f3", "#f472b6", "#db2777"],
    line: "#831843",
    orbit: "#fbcfe8",
    tilt: -20,
    satellite: "#fde68a",
    glyph: (f, l) => (
      <>
        <path d="M9.2 9.8V7.4a2.8 2.8 0 0 1 5.6 0v2.4" fill="none" stroke={l} strokeWidth="1.1" strokeLinecap="round" />
        <path d="M5.8 8.6h12.4l-1 11H6.8Z" fill={f} stroke={l} strokeWidth=".6" />
        <path d="M12 12.2c-1.2-1.6-3.2-.4-2 1.2l2 2 2-2c1.2-1.6-.8-2.8-2-1.2Z" fill={W} />
      </>
    ),
  },
  perfect_day: {
    colors: ["#ccfbf1", "#2dd4bf", "#0d9488"],
    line: "#134e4a",
    orbit: "#99f6e4",
    tilt: -18,
    satellite: "#fde68a",
    glyph: (f, l) => (
      <>
        <path d="M8.8 13.4 7.2 20.2l2.8-1.4 1.6 2-.4-6.8ZM15.2 13.4l1.6 6.8-2.8-1.4-1.6 2 .4-6.8Z" fill="#0f766e" stroke={l} strokeWidth=".4" />
        <circle cx="12" cy="10" r="5.6" fill={f} stroke={l} strokeWidth=".6" />
        <path d="m12 6.8.9 1.9 2.1.3-1.5 1.4.4 2.1L12 11.5l-1.9 1 .4-2.1L9 9l2.1-.3z" fill={W} />
      </>
    ),
  },
  reports_3_day: {
    colors: ["#fee2e2", "#f87171", "#dc2626"],
    line: "#7f1d1d",
    orbit: "#fdba74",
    tilt: -18,
    glyph: (f, l) => (
      <>
        <path d="M7 16.2V12a5 5 0 0 1 10 0v4.2Z" fill={f} stroke={l} strokeWidth=".6" />
        <rect x="5.4" y="16.2" width="13.2" height="2.8" rx=".8" fill="#44403c" />
        <path d="M12 3.4v2M5 6.2l1.4 1.4M19 6.2l-1.4 1.4M3.2 11.6h2M18.8 11.6h2" stroke="#f97316" strokeWidth="1.1" strokeLinecap="round" />
        <path d="M9.6 12.2A2.4 2.4 0 0 1 12 9.8" fill="none" stroke={W} strokeWidth="1" strokeLinecap="round" />
      </>
    ),
  },
};

/** 위성 자리: 궤도 위 한 점을 기울기만큼 돌린 곳 */
function satellitePoint(tilt: number) {
  const t = (-38 * Math.PI) / 180;
  const r = (tilt * Math.PI) / 180;
  const x = 10.6 * Math.cos(t);
  const y = 3.3 * Math.sin(t);
  return { cx: 12 + x * Math.cos(r) - y * Math.sin(r), cy: 12 + x * Math.sin(r) + y * Math.cos(r) };
}

/** 칭호 엠블럼 (칭호 키 = 업적 키). 그림이 없는 키면 아무것도 그리지 않는다 */
export function TitleEmblem({ titleKey, className }: { titleKey: string; className?: string }) {
  const rawId = useId();
  const spec = EMBLEMS[titleKey];
  if (!spec) return null;
  // useId 값의 특수문자는 url(#…)에서 문제가 될 수 있어 뺀다
  const id = `te${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const sat = satellitePoint(spec.tilt);
  return (
    <svg viewBox="0 0 24 24" className={cn("pointer-events-none overflow-visible", className)} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2=".35" y2="1">
          <stop offset="0" stopColor={spec.colors[0]} />
          <stop offset=".5" stopColor={spec.colors[1]} />
          <stop offset="1" stopColor={spec.colors[2]} />
        </linearGradient>
      </defs>
      <ellipse
        cx="12"
        cy="12"
        rx="10.6"
        ry="3.3"
        transform={`rotate(${spec.tilt} 12 12)`}
        fill="none"
        stroke={spec.orbit}
        strokeWidth="1.2"
        opacity=".85"
      />
      {spec.glyph(`url(#${id})`, spec.line)}
      <circle cx={sat.cx} cy={sat.cy} r="1.35" fill={spec.satellite ?? spec.orbit} />
    </svg>
  );
}
