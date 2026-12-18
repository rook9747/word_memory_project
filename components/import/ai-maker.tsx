"use client";

import { ClipboardPaste, Copy, ExternalLink, Plus } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { SimpleSelect } from "@/components/common/simple-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  AI_CHAT_LINKS,
  AI_PROMPT_CONDITION_CHIPS,
  AI_PROMPT_CONDITION_MAX,
  AI_PROMPT_COUNT,
  AI_PROMPT_LEVELS,
  TEMPLATE_HEADER,
} from "@/lib/constants";
import { languageLabel } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { Deck } from "@/lib/types";

function clampCount(value: string) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return AI_PROMPT_COUNT.default;
  return Math.min(AI_PROMPT_COUNT.max, Math.max(AI_PROMPT_COUNT.min, n));
}

function buildPrompt(args: { front: string; back: string; level: string; count: number; condition: string; example: boolean }) {
  const { front, back, level, count, condition, example } = args;
  const header = TEMPLATE_HEADER.join(",");
  return [
    t("단어 암기 앱에 넣을 {front} 단어 목록을 만들어 줘.", { front }),
    "",
    t("[단어 조건]"),
    t("- 수준: {level}", { level }),
    t("- 단어 개수: {count}개", { count }),
    t("- 뜻: {back}로, 자주 쓰는 뜻 1~2개만 짧게", { back }),
    example ? t("- 예문: 그 단어가 들어간 짧고 자연스러운 {front} 예문 1개", { front }) : t("- 예문: 비워 두기"),
    t("- 메모: 아래 추가 조건에서 메모에 넣으라는 것만, 없으면 비워 두기"),
    t("- 같은 단어를 두 번 넣지 않기"),
    ...(condition.trim() ? ["", t("[추가 조건]"), condition.trim()] : []),
    "",
    t("[답하는 방법 (꼭 지켜 줘)]"),
    t("- 파일은 만들지 말고, CSV 글을 코드 블록 하나에 담아서 답해 줘"),
    t("- 첫 줄은 제목 줄: {header}", { header }),
    t("- 둘째 줄부터 한 줄에 단어 하나"),
    t("- 쉼표나 큰따옴표가 들어간 칸은 큰따옴표로 감싸기"),
    t("- 코드 블록 밖에는 설명을 쓰지 않기"),
  ].join("\n");
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-extrabold text-primary-foreground tabular-nums">
        {n}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3 pt-0.5">
        <h3 className="text-base font-extrabold text-ink">{title}</h3>
        {children}
      </div>
    </li>
  );
}

/** 단어 넣기 'AI로 만들기': 조건 고르기 → 프롬프트 복사·AI 열기 → AI 답 붙여넣기 (아래 미리보기로 이어짐) */
export function AiMaker({ deck, text, onTextChange }: { deck: Deck; text: string; onTextChange: (text: string) => void }) {
  const id = useId();
  const [level, setLevel] = useState<string>(AI_PROMPT_LEVELS[2].value);
  const [countText, setCountText] = useState(String(AI_PROMPT_COUNT.default));
  const [condition, setCondition] = useState("");
  const [example, setExample] = useState(true);

  const levelOptions = AI_PROMPT_LEVELS.map((item) => ({ value: item.value, label: item.label }));
  const prompt = buildPrompt({
    front: languageLabel(deck.lang_front),
    back: languageLabel(deck.lang_back),
    level: levelOptions.find((item) => item.value === level)?.label ?? "",
    count: clampCount(countText),
    condition,
    example,
  });

  function addChip(chip: string) {
    setCondition((prev) => {
      const base = prev.trimEnd();
      return (base ? `${base}, ${chip}` : chip).slice(0, AI_PROMPT_CONDITION_MAX);
    });
  }

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      toast.success(t("프롬프트를 복사했어요. AI 채팅 입력칸에 붙여넣고 보내세요."));
    } catch {
      toast.error(t("복사하지 못했어요. 아래 '프롬프트 보기'에서 직접 선택해 복사해 주세요."));
    }
  }

  async function pasteAnswer() {
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        toast.error(t("복사한 내용이 없어요. AI 답을 먼저 복사해 주세요."));
        return;
      }
      onTextChange(text.trim() ? `${text.trimEnd()}\n${clip}` : clip);
    } catch {
      toast.error(t("붙여넣기를 할 수 없어요. 아래 칸을 길게 눌러 직접 붙여넣어 주세요."));
    }
  }

  return (
    <ol className="flex flex-col gap-6 rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <Step n={1} title={t("어떤 단어가 필요한지 골라요")}>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-level`}>{t("레벨")}</Label>
            <SimpleSelect id={`${id}-level`} value={level} onValueChange={setLevel} options={levelOptions} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-count`}>{t("단어 개수")}</Label>
            <Input
              id={`${id}-count`}
              type="number"
              inputMode="numeric"
              min={AI_PROMPT_COUNT.min}
              max={AI_PROMPT_COUNT.max}
              value={countText}
              onChange={(event) => setCountText(event.target.value)}
              onBlur={() => setCountText(String(clampCount(countText)))}
              className="h-10 rounded-xl"
            />
          </div>
          <div className="col-span-2 flex items-center justify-between gap-3">
            <Label htmlFor={`${id}-example`}>{t("예문 넣기")}</Label>
            <Switch id={`${id}-example`} checked={example} onCheckedChange={setExample} />
          </div>
          <div className="col-span-2 flex flex-col gap-1.5">
            <Label htmlFor={`${id}-condition`}>{t("원하는 주제·조건 (선택)")}</Label>
            <Textarea
              id={`${id}-condition`}
              value={condition}
              maxLength={AI_PROMPT_CONDITION_MAX}
              rows={2}
              placeholder={t("예) 여행 영어 위주, 품사를 메모에, 너무 쉬운 단어는 빼 줘")}
              onChange={(event) => setCondition(event.target.value)}
              className="resize-none rounded-xl"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              {AI_PROMPT_CONDITION_CHIPS.map((chip) => (
                <Button key={chip} type="button" variant="outline" size="xs" className="rounded-full" onClick={() => addChip(chip)} data-icon="inline-start">
                  <Plus />
                  {chip}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </Step>

      <Step n={2} title={t("프롬프트를 복사해 AI에게 보내요")}>
        <p className="text-sm text-ink-muted">
          {t("아래 버튼을 누르면 프롬프트가 복사되고 AI 채팅이 열려요. 입력칸을 길게 눌러 붙여넣은 뒤 보내기만 하면 돼요.")}
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {AI_CHAT_LINKS.map((link, index) => (
            <a
              key={link.name}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => void copyPrompt()}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-bold text-ink transition-colors hover:border-primary hover:text-primary data-[primary=true]:border-primary data-[primary=true]:bg-primary data-[primary=true]:text-primary-foreground data-[primary=true]:hover:bg-primary/90"
              data-primary={index === 0}
            >
              <ExternalLink className="size-4" aria-hidden />
              {t("복사하고 {name} 열기", { name: link.name })}
            </a>
          ))}
        </div>
        <details className="group rounded-xl border border-border bg-canvas px-3 py-2">
          <summary className="cursor-pointer text-sm font-bold text-ink-muted select-none">{t("프롬프트 보기")}</summary>
          <div className="mt-2 flex flex-col gap-2">
            <Textarea
              readOnly
              aria-label={t("프롬프트")}
              value={prompt}
              rows={10}
              className="resize-none bg-surface font-mono text-xs leading-relaxed"
            />
            <Button size="sm" variant="outline" className="self-end" onClick={() => void copyPrompt()} data-icon="inline-start">
              <Copy />
              {t("복사만 하기")}
            </Button>
          </div>
        </details>
      </Step>

      <Step n={3} title={t("AI 답을 복사해 여기에 붙여넣어요")}>
        <p className="text-sm text-ink-muted">
          {t("AI 답의 코드 블록 위에 있는 '복사' 버튼을 누른 뒤 돌아와서 아래 버튼을 누르세요. 답이 길어 끊기면 AI에게 '계속'이라고 하고 이어서 붙여넣으면 돼요.")}
        </p>
        <Button variant="secondary" className="self-start" onClick={() => void pasteAnswer()} data-icon="inline-start">
          <ClipboardPaste />
          {t("복사한 답 붙여넣기")}
        </Button>
        <Textarea
          aria-label={t("AI 답")}
          value={text}
          onChange={(event) => onTextChange(event.target.value)}
          placeholder={t("여기에 AI 답을 붙여넣으면 아래에 단어 미리보기가 나와요.")}
          className="min-h-36 rounded-xl bg-surface font-mono text-sm"
        />
        {text.trim() !== "" && (
          <p className="text-xs text-ink-muted">
            {t("앞뒤 설명 글과 ``` 표시는 빼고 단어만 읽어요.")}
          </p>
        )}
      </Step>
    </ol>
  );
}
