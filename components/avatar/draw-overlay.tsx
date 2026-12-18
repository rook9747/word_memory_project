"use client";

import { cn } from "cn";
import { CircleCheck, Gift } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { BackgroundArt } from "@/components/avatar/background-art";
import { RarityBadge } from "@/components/avatar/character-thumb";
import { Character3D } from "@/components/character3d";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { useSoundEffects, useSoundVolume } from "@/hooks/use-sound-effects";
import { parseAvatarConfig } from "@/lib/avatar";
import { REVEAL_BY_RARITY, type ItemSlot } from "@/lib/constants";
import { openBox, saveAvatar, toUserMessage } from "@/lib/data";
import { formatNumber } from "@/lib/format";
import type { RevealPhase } from "@/lib/reveal-timeline";
import { playSound, unlockSounds } from "@/lib/sound-effects";
import type { Box, OpenBoxResult } from "@/lib/types";
import { t } from "@/lib/i18n";

/** 캐릭터 뽑기 진행 상태. draw는 버튼에서만 부른다 (효과에서 부르면 개발 모드에서 두 번 뽑힐 수 있다) */
export function useCharacterDraw(onDrawn: (result: OpenBoxResult) => void) {
  const { refreshProfile } = useAuth();
  const [open, setOpen] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [result, setResult] = useState<OpenBoxResult | null>(null);
  const [round, setRound] = useState(0);
  // 지금(또는 마지막으로) 여는 상자: 연출 상자 모양 · 한 번 더 뽑기에 쓴다
  const [box, setBox] = useState<Box | null>(null);
  const busy = useRef(false);

  /** useMileage: 확정 상자 마일리지로 최고급 상자를 무료로 연다 */
  async function draw(target: Box, { useMileage = false }: { useMileage?: boolean } = {}) {
    if (busy.current) return;
    busy.current = true;
    // 버튼을 누른 이 순간에 소리 낼 준비를 해 둔다 (브라우저 자동 재생 막기)
    unlockSounds();
    setBox(target);
    setOpen(true);
    setDrawing(true);
    setResult(null);
    try {
      const drawn = await openBox(target.key, useMileage);
      onDrawn(drawn);
      setResult(drawn);
      setRound((value) => value + 1);
    } catch (error) {
      toast.error(toUserMessage(error, t("상자를 열지 못했어요.")));
      setOpen(false);
      return;
    } finally {
      busy.current = false;
      setDrawing(false);
    }
    await refreshProfile();
  }

  function close() {
    if (!busy.current) setOpen(false);
  }

  return { open, drawing, result, round, box, draw, close };
}

export type CharacterDraw = ReturnType<typeof useCharacterDraw>;

// 뽑은 종류별 결과 문구
const RESULT_TEXTS: Record<ItemSlot, { gained: string; current: string; use: string; done: string; failed: string }> = {
  character: {
    gained: t("새 캐릭터 획득!"),
    current: t("대표 캐릭터예요"),
    use: t("대표로 쓰기"),
    done: t("대표 캐릭터로 정했어요."),
    failed: t("대표 캐릭터를 바꾸지 못했어요."),
  },
  background: {
    gained: t("새 배경 획득!"),
    current: t("지금 쓰는 배경이에요"),
    use: t("바로 쓰기"),
    done: t("배경을 바꿨어요."),
    failed: t("배경을 바꾸지 못했어요."),
  },
  dance: {
    gained: t("새 춤 획득!"),
    current: t("지금 추는 춤이에요"),
    use: t("바로 쓰기"),
    done: t("춤을 바꿨어요."),
    failed: t("춤을 바꾸지 못했어요."),
  },
};

/**
 * 뽑기 연출 화면: 받침대 위 상자가 열리며 캐릭터가 튀어나오고, 연출이 끝나면 이름 · 획득 표시 · 버튼이 나온다.
 * 에픽 · 전설은 조명 연출 동안 화면이 어두워지고 캐릭터 뒤에 빛살이 돈다(전설은 가장자리도 번쩍). 배경 · 춤도 같은 상자 연출을 거치고
 * 지금 대표 캐릭터가 튀어나온다(없으면 상자만 열림). 배경은 뚜껑이 열리면 무대 뒤로 그 배경 그림이 펼쳐지고, 춤은 캐릭터가 나온 뒤 그 춤을 춘다.
 * remaining: 지금 상자에서 더 나올 수 있는 아이템 수
 */
export function DrawOverlay({ state, remaining }: { state: CharacterDraw; remaining: number }) {
  const { profile, refreshProfile } = useAuth();
  const { open, drawing, result, round, box, draw, close } = state;
  const soundOn = useSoundEffects();
  const volume = useSoundVolume();
  // 등장 연출이 어디까지 왔는지(회차가 바뀌면 처음부터) · 화면을 눌러 연출을 건너뛴 회차
  const [stage, setStage] = useState<{ round: number; phase: RevealPhase | null }>({ round: 0, phase: null });
  const [skippedRound, setSkippedRound] = useState(0);
  const [saving, setSaving] = useState(false);
  const isBackground = result?.slot === "background";
  const isCharacter = result?.slot === "character";
  const phase = stage.round === round ? stage.phase : null;
  const revealed = result !== null && phase === "idle";
  // 에픽 · 전설(위에서 쏘는 조명이 있는 등급)의 빛 색 · 튀어나온 뒤 결과가 나오기 전(조명 연출 중)
  const effect = result ? REVEAL_BY_RARITY[result.rarity] : null;
  const light = effect && effect.spotlights > 0 && effect.glow ? `var(${effect.glow})` : null;
  const spotlit = light !== null && phase !== null && !revealed;
  const config = parseAvatarConfig(profile?.avatar_config);
  const isCurrent = result !== null && (result.equipped || config[result.slot] === result.asset_key);
  const text = result ? RESULT_TEXTS[result.slot] : null;
  if (!box) return null;
  // 프로필을 다시 읽기 전에도 맞도록 뽑기 결과의 잔액을 먼저 쓴다
  const shortage = box.price - (result?.coins ?? profile?.coins ?? 0);

  async function handleUse() {
    if (!result || !text) return;
    setSaving(true);
    try {
      await saveAvatar(
        result.slot === "background"
          ? { background: result.asset_key }
          : result.slot === "dance"
            ? { dance: result.asset_key }
            : { character: result.asset_key },
      );
      await refreshProfile();
      toast.success(text.done);
    } catch (error) {
      toast.error(toUserMessage(error, text.failed));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !saving && close()}>
      <DialogContent
        showCloseButton={false}
        className="inset-0 flex h-dvh max-w-none translate-x-0 translate-y-0 flex-col items-center overflow-x-hidden overflow-y-auto rounded-none bg-primary-soft p-6 ring-0 sm:max-w-none"
        onClick={() => result && !revealed && setSkippedRound(round)}
      >
        <DialogTitle className="sr-only">{t("보물상자 뽑기")}</DialogTitle>
        {/* 조명 연출 중 어둡게 · 전설 가장자리 번쩍임: 내용보다 먼저 둬야 내용이 그 위에 그려진다 */}
        {light && (
          <div
            aria-hidden
            className={cn(
              "pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_50%_40%,rgb(0_0_0/0.45),rgb(0_0_0/0.8))] transition-opacity duration-700",
              spotlit ? "opacity-100" : "opacity-0",
            )}
          />
        )}
        {spotlit && effect?.edge && (
          <div
            aria-hidden
            className="pointer-events-none fixed inset-0 animate-edge-flash motion-reduce:hidden"
            style={{ boxShadow: `inset 0 0 6rem 1.5rem ${light}` }}
          />
        )}
        {/* my-auto: 화면보다 길어져도 위쪽까지 스크롤된다 (justify-center는 위가 잘린다) */}
        <div className="relative my-auto flex w-full max-w-sm flex-col items-center gap-4">
          <div
            role="img"
            aria-label={revealed && result ? result.name : t("뽑는 중")}
            className="relative aspect-square w-full max-w-[min(100%,52dvh)]"
          >
            {/* 캐릭터가 튀어나오면 뒤에서 천천히 도는 빛살 (결과 화면에서는 옅게). 무대(캔버스)보다 먼저 둬 뒤에 그린다 */}
            {light && (
              <div
                aria-hidden
                className={cn(
                  "pointer-events-none absolute -inset-[20%] overflow-hidden transition-opacity duration-700 [mask-image:radial-gradient(closest-side,#000_15%,transparent)]",
                  phase === null ? "opacity-0" : revealed ? "opacity-40" : "opacity-90",
                )}
              >
                <div
                  className="size-full animate-rays-spin motion-reduce:animate-none"
                  style={{
                    backgroundImage: `repeating-conic-gradient(transparent 0deg, ${light} 8deg, transparent 16deg 30deg)`,
                  }}
                />
              </div>
            )}
            {/* 배경: 뚜껑이 열리면 무대 뒤로 뽑은 배경 그림이 펼쳐진다 */}
            {isBackground && result && (
              <div
                aria-hidden
                className={cn(
                  "absolute inset-0 overflow-hidden rounded-2xl border border-border transition duration-500",
                  phase === null ? "scale-90 opacity-0" : "scale-100 opacity-100",
                )}
              >
                <BackgroundArt assetKey={result.asset_key} className="absolute inset-0 size-full" />
              </div>
            )}
            <Character3D
              assetKey={result ? (isCharacter ? result.asset_key : config.character) : null}
              emptyReveal={result !== null && !isCharacter && !config.character}
              dance={result?.slot === "dance" ? result.asset_key : null}
              reveal
              rarity={result?.rarity}
              revealKey={round}
              chest={box.tier}
              finishReveal={result !== null && skippedRound === round}
              onChestCue={soundOn ? (cue) => playSound(cue.sound, { strength: cue.strength, volume }) : undefined}
              onRevealPhase={(next) => {
                setStage({ round, phase: next });
                // 전설은 튀어나올 때 팡파르
                if (next === "spawn" && soundOn && effect?.fanfare) playSound("fanfare", { volume });
              }}
            />
          </div>
          <div aria-live="polite" className="flex min-h-48 w-full flex-col items-center gap-4 text-center">
            {revealed && result && text ? (
              <div className="flex w-full animate-in flex-col items-center gap-4 duration-300 fade-in">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-3 py-1 text-sm font-bold text-success-ink">
                  <CircleCheck className="size-4" aria-hidden />
                  {text.gained}
                </span>
                <div className="flex flex-col items-center gap-1.5">
                  <RarityBadge rarity={result.rarity} />
                  <p className="text-2xl font-extrabold tracking-tight text-ink">{result.name}</p>
                  {isCurrent && <p className="text-sm font-semibold text-ink-muted">{text.current}</p>}
                </div>
                <div className="grid w-full grid-cols-2 gap-2">
                  {!isCurrent && (
                    <Button variant="outline" size="lg" disabled={saving} onClick={handleUse}>
                      {saving ? t("바꾸는 중…") : text.use}
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="lg"
                    className={isCurrent ? "col-span-2" : undefined}
                    disabled={saving || remaining === 0 || shortage > 0}
                    onClick={() => void draw(box)}
                  >
                    <Gift data-icon="inline-start" aria-hidden />
                    {remaining === 0 ? t("모두 모았어요") : t("한 번 더 · {0}코인", { 0: formatNumber(box.price) })}
                  </Button>
                  <Button size="lg" className="col-span-2" disabled={saving} onClick={close}>
                    {t("확인")}
                  </Button>
                </div>
                {remaining > 0 && shortage > 0 && (
                  <p className="text-xs font-semibold text-ink-muted tabular-nums">
                    {t("한 번 더 뽑으려면 {0}코인 더 필요해요", { 0: formatNumber(shortage) })}
                  </p>
                )}
              </div>
            ) : (
              drawing && <p className="text-sm font-semibold text-ink-muted">{t("뽑는 중…")}</p>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
