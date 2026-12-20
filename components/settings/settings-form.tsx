"use client";

import { PageBreadcrumb } from "@/components/layout/page-breadcrumb";
import { useState } from "react";
import { toast } from "sonner";
import { OptionButtons } from "@/components/common/option-buttons";
import { SimpleSelect, type SelectOption } from "@/components/common/simple-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/contexts/AuthContext";
import { saveSoundEffects, saveSoundVolume, useSoundEffects, useSoundVolume } from "@/hooks/use-sound-effects";
import { saveTheme, useTheme } from "@/hooks/use-theme";
import { useTts } from "@/hooks/use-tts";
import { BREADCRUMB_LABELS, DAILY_LIMIT_MAX, RETENTION_RANGE, SOUND_VOLUME_RANGE, THEME_LABELS, THEMES } from "@/lib/constants";
import { toUserMessage, updateSettings } from "@/lib/data";
import { parseSteps } from "@/lib/fsrs";
import type { Profile } from "@/lib/types";
import { changeLocale, getLocale, isLocale, LOCALES, t } from "@/lib/i18n";

const AUTO_VOICE = "__auto";

function parseLimit(value: string): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const number = Number(value);
  return number >= 0 && number <= DAILY_LIMIT_MAX ? number : null;
}

function Field({ label, htmlFor, help, error, children }: {
  label: string;
  htmlFor?: string;
  help?: string;
  error?: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 border-b border-border px-5 py-5 last:border-b-0 sm:flex-row sm:items-start sm:gap-8">
      <div className="sm:w-56 sm:shrink-0">
        <Label htmlFor={htmlFor} className="text-sm font-bold text-ink">
          {label}
        </Label>
        {help && <p className="mt-1 text-xs leading-relaxed text-ink-muted">{help}</p>}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        {children}
        {error && <p className="text-xs font-semibold text-destructive">{error}</p>}
      </div>
    </div>
  );
}

/** 화면 언어: 계정과 이 브라우저에 저장하고 새로고침해서 모든 문구를 바꾼다 */
function LanguageField({ profileId }: { profileId: string }) {
  const current = getLocale();
  const [busy, setBusy] = useState(false);

  async function choose(value: string) {
    if (busy || !isLocale(value) || value === current) return;
    setBusy(true);
    try {
      await updateSettings(profileId, { locale: value });
      changeLocale(value);
    } catch (error) {
      toast.error(toUserMessage(error, t("언어를 저장하지 못했어요.")));
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-surface">
      <Field
        label={`${t("화면 언어")} · Language`}
        help={t("메뉴와 안내 문구의 언어예요. 계정에 저장돼 다른 기기에서도 같은 언어로 보여요.")}
      >
        <OptionButtons
          label={t("화면 언어")}
          options={LOCALES.map((item) => ({ value: item.code, label: item.label, disabled: busy }))}
          value={current}
          onChange={(value) => void choose(value)}
        />
        {busy && <p className="text-xs font-semibold text-ink-muted">{t("저장 중…")}</p>}
      </Field>
    </div>
  );
}

/** 화면 테마: 누르면 바로 바뀌고 이 기기에만 저장한다 */
function ThemeField() {
  const theme = useTheme();
  return (
    <div className="rounded-2xl border border-border bg-surface">
      <Field
        label={t("화면 테마")}
        help={t("화면 색이에요. '기기 설정'은 휴대폰·컴퓨터의 다크 모드를 따라가요. 이 기기에만 저장돼요.")}
      >
        <OptionButtons
          label={t("화면 테마")}
          options={THEMES.map((value) => ({ value, label: THEME_LABELS[value] }))}
          value={theme}
          onChange={(value) => {
            const next = THEMES.find((item) => item === value);
            if (next) saveTheme(next);
          }}
        />
      </Field>
    </div>
  );
}

function SettingsFields({ profile }: { profile: Profile }) {
  const { refreshProfile } = useAuth();
  const { supported, voices } = useTts();
  const [retention, setRetention] = useState(Math.round(profile.desired_retention * 100));
  const [newLimit, setNewLimit] = useState(String(profile.daily_new_limit));
  const [reviewLimit, setReviewLimit] = useState(String(profile.daily_review_limit));
  const [steps, setSteps] = useState(profile.learning_steps.join(" "));
  const [voice, setVoice] = useState(profile.tts_voice ?? AUTO_VOICE);
  const [autoplay, setAutoplay] = useState(profile.tts_autoplay);
  // 효과음은 계정이 아니라 이 기기에 저장한다
  const soundOn = useSoundEffects();
  const [sound, setSound] = useState(soundOn);
  const savedVolume = useSoundVolume();
  const [volume, setVolume] = useState(savedVolume);
  const [busy, setBusy] = useState(false);

  const parsedNew = parseLimit(newLimit);
  const parsedReview = parseLimit(reviewLimit);
  const parsedSteps = parseSteps(steps);
  const valid = parsedNew !== null && parsedReview !== null && parsedSteps !== null;

  const voiceOptions: SelectOption[] = [
    { value: AUTO_VOICE, label: t("자동 (덱 언어의 기본 음성)") },
    ...voices.map((item) => ({ value: item.voiceURI, label: `${item.name} (${item.lang})` })),
  ];
  // 저장된 음성이 이 기기에 없으면 목록에 이름만 남겨 둔다
  if (voice !== AUTO_VOICE && !voices.some((item) => item.voiceURI === voice)) {
    voiceOptions.push({ value: voice, label: t("저장된 음성 (이 기기에 없음)") });
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!valid) return;
    setBusy(true);
    try {
      await updateSettings(profile.id, {
        desired_retention: retention / 100,
        daily_new_limit: parsedNew,
        daily_review_limit: parsedReview,
        learning_steps: parsedSteps,
        tts_voice: voice === AUTO_VOICE ? null : voice,
        tts_autoplay: autoplay,
      });
      await refreshProfile();
      saveSoundEffects(sound);
      saveSoundVolume(volume);
      toast.success(t("설정을 저장했어요."));
    } catch (error) {
      toast.error(toUserMessage(error, t("설정을 저장하지 못했어요.")));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="rounded-2xl border border-border bg-surface">
        <Field
          label={t("목표 기억률")}
          help={t("복습할 때 기억하고 있을 확률이에요. 높일수록 더 자주 복습해서 하루 복습량이 늘어나요.")}
        >
          <div className="flex items-center gap-4">
            <Slider
              aria-label={t("목표 기억률")}
              min={RETENTION_RANGE.min * 100}
              max={RETENTION_RANGE.max * 100}
              step={RETENTION_RANGE.step * 100}
              value={[retention]}
              onValueChange={(value) => setRetention(Array.isArray(value) ? value[0] : (value as number))}
              className="flex-1"
            />
            <span className="w-12 text-right text-sm font-extrabold text-primary tabular-nums">{retention}%</span>
          </div>
        </Field>
        <Field
          label={t("신규 카드 하루 한도")}
          htmlFor="new-limit"
          help={t("하루에 처음 보는 카드 수예요.")}
          error={parsedNew === null ? t("0~{0} 사이 숫자를 넣어 주세요.", { 0: DAILY_LIMIT_MAX }) : null}
        >
          <Input
            id="new-limit"
            inputMode="numeric"
            value={newLimit}
            onChange={(e) => setNewLimit(e.target.value)}
            className="h-10 w-32 rounded-xl"
          />
        </Field>
        <Field
          label={t("복습 하루 한도")}
          htmlFor="review-limit"
          help={t("하루에 볼 복습 카드 수의 상한이에요. 학습 중인 카드는 한도와 관계없이 보여줘요.")}
          error={parsedReview === null ? t("0~{0} 사이 숫자를 넣어 주세요.", { 0: DAILY_LIMIT_MAX }) : null}
        >
          <Input
            id="review-limit"
            inputMode="numeric"
            value={reviewLimit}
            onChange={(e) => setReviewLimit(e.target.value)}
            className="h-10 w-32 rounded-xl"
          />
        </Field>
        <Field
          label={t("학습 단계")}
          htmlFor="learning-steps"
          help={t("새 카드를 처음 볼 때 다시 보여줄 간격이에요. m=분, h=시간, d=일 (예: 1m 10m)")}
          error={parsedSteps === null ? t("‘1m 10m’처럼 숫자와 m·h·d를 띄어 써 주세요.") : null}
        >
          <Input
            id="learning-steps"
            value={steps}
            onChange={(e) => setSteps(e.target.value)}
            className="h-10 w-48 rounded-xl font-mono"
          />
        </Field>
        <Field
          label={t("발음 음성")}
          htmlFor="tts-voice"
          help={t("고른 음성의 언어가 덱 언어와 다르면 덱 언어의 기본 음성을 써요.")}
        >
          {supported ? (
            <SimpleSelect id="tts-voice" value={voice} options={voiceOptions} onValueChange={setVoice} />
          ) : (
            <p className="text-sm text-ink-muted">{t("이 브라우저는 음성 읽기를 지원하지 않아요.")}</p>
          )}
        </Field>
        <Field
          label={t("단어 자동 발음")}
          htmlFor="tts-autoplay"
          help={t("간격 반복학습과 플래시카드에서 단어가 나올 때 발음을 들려줘요. 꺼도 스피커 버튼으로 들을 수 있어요.")}
        >
          <Switch
            id="tts-autoplay"
            checked={autoplay}
            disabled={!supported}
            onCheckedChange={(checked) => setAutoplay(checked)}
          />
        </Field>
        <Field label={t("효과음")} htmlFor="sound-effects" help={t("보물상자를 열 때 소리를 내요. 이 기기에만 적용돼요.")}>
          <Switch id="sound-effects" checked={sound} onCheckedChange={(checked) => setSound(checked)} />
        </Field>
        <Field label={t("효과음 크기")} help={t("효과음을 끄면 조절할 수 없어요.")}>
          <div className="flex items-center gap-4">
            <Slider
              aria-label={t("효과음 크기")}
              min={SOUND_VOLUME_RANGE.min}
              max={SOUND_VOLUME_RANGE.max}
              step={SOUND_VOLUME_RANGE.step}
              value={[volume]}
              disabled={!sound}
              onValueChange={(value) => setVolume(Array.isArray(value) ? value[0] : (value as number))}
              className="flex-1"
            />
            <span className="w-12 text-right text-sm font-extrabold text-primary tabular-nums">{volume}%</span>
          </div>
        </Field>
      </div>
      <Button type="submit" size="lg" className="self-end" disabled={busy || !valid}>
        {busy ? t("저장 중…") : t("저장")}
      </Button>
    </form>
  );
}

export function SettingsForm() {
  const { profile } = useAuth();
  if (!profile) return null;
  return (
    <>
      <PageBreadcrumb items={[{ label: BREADCRUMB_LABELS.settings }]} />
      <h1 className="text-2xl font-extrabold tracking-tight text-ink">{t("학습 설정")}</h1>
      <LanguageField profileId={profile.id} />
      <ThemeField />
      <SettingsFields key={profile.id} profile={profile} />
    </>
  );
}
