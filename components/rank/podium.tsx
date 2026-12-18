"use client";

import { cn } from "cn";
import { Crown } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { BackgroundArt } from "@/components/avatar/background-art";
import { Character3D } from "@/components/character3d";
import { TitleBadge } from "@/components/achievements/title-badge";
import { ProfileIcon } from "@/components/profile/profile-icon";
import { NICKNAME_FALLBACK, PODIUM_CONFETTI, PODIUM_ENTRANCE_GAP, PODIUM_SIZE } from "@/lib/constants";
import { formatNumber } from "@/lib/format";
import type { LeaderboardRow } from "@/lib/types";
import { t } from "@/lib/i18n";

/** 받침대 · 칸 테두리 색은 실제 순위로 (XP가 같아 1위가 둘이면 둘 다 금) */
const MEDALS = [
  { block: "bg-coin", ring: "ring-coin" },
  { block: "bg-surface-subtle", ring: "ring-surface-subtle" },
  { block: "bg-streak", ring: "ring-streak" },
] as const;
/** 자리(순위표 순서 0 · 1 · 2)별 받침대 높이: 가운데 1등 자리가 가장 높다 */
const PEDESTAL_HEIGHTS = ["h-20 sm:h-28", "h-14 sm:h-20", "h-10 sm:h-14"];
/** 화면에 놓는 순서: 왼쪽 2등 · 가운데 1등 · 오른쪽 3등 자리 */
const SEATS = [1, 0, 2];
const CONFETTI_COLORS = ["bg-coin", "bg-primary", "bg-epic", "bg-success", "bg-streak", "bg-xp"];

/** 1등이 착지하면 한 번 떨어지는 색종이. 자리 · 색 · 속도를 순서대로 흩어 매번 같은 모양 */
function Confetti() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-30 motion-reduce:hidden">
      {Array.from({ length: PODIUM_CONFETTI }, (_, index) => (
        <span
          key={index}
          className={cn(
            "absolute top-0 h-3 w-2 animate-confetti-fall rounded-[2px]",
            CONFETTI_COLORS[index % CONFETTI_COLORS.length],
          )}
          style={
            {
              left: `${(index * 37) % 100}%`,
              animationDelay: `${(index % 8) * 0.07}s`,
              animationDuration: `${2.2 + (index % 5) * 0.25}s`,
              "--confetti-drift": `${(index % 2 ? 1 : -1) * (1 + (index % 3))}rem`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** 위에서 비추는 무대 조명 2개. 서로 반대로 좌우로 천천히 흔들린다 */
function Spotlights() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-20">
      {["left-[6%]", "right-[6%]"].map((side, index) => (
        <span
          key={side}
          className={cn(
            "absolute -top-6 h-[120%] w-2/5 origin-top bg-linear-to-b from-on-primary/25 to-transparent [clip-path:polygon(45%_0,55%_0,100%_100%,0_100%)] motion-safe:animate-spotlight-sway",
            side,
          )}
          style={index ? { animationDirection: "alternate-reverse" } : undefined}
        />
      ))}
    </div>
  );
}

/** 시상대 한 자리: (1등은 왕관) 그 사람의 배경 위 캐릭터 · 닉네임 · XP, 아래 받침대. 사람이 없으면 빈 받침대만 */
function PodiumSeat({
  place,
  row,
  shown,
  paused,
  onOpen,
  onLanded,
}: {
  place: number;
  row: LeaderboardRow | null;
  shown: boolean;
  paused: boolean;
  onOpen: (row: LeaderboardRow) => void;
  onLanded?: () => void;
}) {
  const medal = row ? MEDALS[Math.min(row.rank, MEDALS.length) - 1] : null;
  const nickname = row?.nickname || NICKNAME_FALLBACK;
  return (
    <div className="flex min-w-0 flex-col items-center">
      {row && (
        <div
          className={cn(
            "relative flex w-full min-w-0 flex-col items-center gap-1 pb-2",
            shown ? "motion-safe:animate-podium-rise" : "invisible",
          )}
        >
          {place === 0 && (
            <Crown aria-hidden className="mb-1 size-7 fill-coin text-coin motion-safe:animate-bounce sm:size-9" />
          )}
          <div className={cn("relative aspect-square w-full overflow-hidden rounded-xl ring-3", medal?.ring)}>
            <BackgroundArt assetKey={row.background_key} className="absolute inset-0 size-full" />
            {/* 자기 차례에 올라올 때 3D를 붙여 캐릭터가 튀어나와 착지하는 연출이 그때 시작된다 */}
            {shown && (
              <div className="absolute inset-0">
                {row.character_key ? (
                  <Character3D
                    assetKey={row.character_key}
                    reveal
                    rarity={place === 0 ? "legendary" : "common"}
                    dance={row.dance_key}
                    cheer
                    paused={paused}
                    onRevealPhase={(phase) => {
                      if (phase === "bounce" || phase === "idle") onLanded?.();
                    }}
                  />
                ) : (
                  <div className="flex size-full items-center justify-center">
                    <ProfileIcon icon={row.icon} className="size-1/2" />
                  </div>
                )}
              </div>
            )}
          </div>
          {row.title_key && <TitleBadge titleKey={row.title_key} className="mt-1.5 max-w-full" />}
          <span className="mt-1 flex w-full min-w-0 items-center justify-center gap-1">
            <span className="truncate text-xs font-bold text-on-primary sm:text-sm">{nickname}</span>
            {row.is_me && (
              <span className="shrink-0 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-on-primary">
                {t("나")}
              </span>
            )}
          </span>
          <span className="text-[11px] font-semibold text-on-primary/70 tabular-nums sm:text-xs">
            {formatNumber(row.xp)} XP
          </span>
          {/* 3D 캔버스를 버튼 안에 넣지 않으려고 자리 전체를 덮는 투명 버튼 */}
          <button
            type="button"
            aria-label={t("{0}위 {1}{2}, 프로필 보기", { 0: formatNumber(row.rank), 1: nickname, 2: row.is_me ? t(" (나)") : "" })}
            onClick={() => onOpen(row)}
            className="absolute inset-0 z-10 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </div>
      )}
      <div
        aria-hidden
        className={cn(
          "flex w-full justify-center rounded-t-lg pt-1.5",
          PEDESTAL_HEIGHTS[place],
          medal ? medal.block : "bg-on-primary/10",
        )}
      >
        {row && <span className="text-2xl font-extrabold text-legendary-bg tabular-nums sm:text-4xl">{row.rank}</span>}
      </div>
    </div>
  );
}

/**
 * XP 랭크 맨 위 1 · 2 · 3등 시상대. 칸마다 그 사람의 배경 위에서 3D 캐릭터가 그 사람의 춤(없으면 기쁨 동작)을 추고,
 * 캐릭터가 없으면 2D 아이콘. 3등 → 2등 → 1등 순서로 올라오고 1등이 착지하면 색종이. 화면 밖이거나 paused면 3D를 멈춘다
 */
export function Podium({
  rows,
  paused,
  onOpen,
}: {
  rows: LeaderboardRow[];
  paused: boolean;
  onOpen: (row: LeaderboardRow) => void;
}) {
  const people = rows.slice(0, PODIUM_SIZE);
  const count = people.length;
  // 올라온 자리 수: 3등 자리부터 하나씩 (동작 줄이기면 한꺼번에)
  const [entered, setEntered] = useState(0);
  const [landed, setLanded] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timers = Array.from({ length: count }, (_, index) =>
      window.setTimeout(() => setEntered(index + 1), reduce ? 0 : index * PODIUM_ENTRANCE_GAP * 1000),
    );
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [count]);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // 1등 캐릭터가 착지하면(캐릭터가 없으면 올라오자마자) 색종이
  const confetti = count > 0 && entered >= count && (landed || !people[0].character_key);

  // 흔들리는 조명이 무대 밖으로 넘쳐도 포커스가 무대를 옆으로 밀지 않게 스크롤 없이 자른다(overflow-clip)
  return (
    <section
      ref={ref}
      aria-label={t("1 · 2 · 3등 시상대")}
      className="relative overflow-clip rounded-2xl border border-legendary-card bg-legendary-bg px-3 pt-6 sm:px-6 sm:pt-8"
    >
      <Spotlights />
      {confetti && <Confetti />}
      <div className="relative z-10 mx-auto grid max-w-3xl grid-cols-[1fr_1.2fr_1fr] items-end gap-2 sm:gap-4">
        {SEATS.map((place) => (
          <PodiumSeat
            key={place}
            place={place}
            row={people[place] ?? null}
            shown={entered >= count - place}
            paused={paused || !onScreen}
            onOpen={onOpen}
            onLanded={place === 0 ? () => setLanded(true) : undefined}
          />
        ))}
      </div>
    </section>
  );
}
