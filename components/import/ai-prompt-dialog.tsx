"use client";

import { Copy, Plus } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { SimpleSelect } from "@/components/common/simple-select";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  AI_PROMPT_CONDITION_CHIPS,
  AI_PROMPT_CONDITION_MAX,
  AI_PROMPT_COUNT,
  AI_PROMPT_LEVELS,
  LANGUAGES,
  TEMPLATE_FILE_NAME,
  TEMPLATE_HEADER,
} from "@/lib/constants";
import { formatNumber } from "@/lib/format";
import type { Deck } from "@/lib/types";

function languageLabel(code: string) {
  return LANGUAGES.find((item) => item.code === code)?.label ?? code;
}

function clampCount(value: string) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return AI_PROMPT_COUNT.default;
  return Math.min(AI_PROMPT_COUNT.max, Math.max(AI_PROMPT_COUNT.min, n));
}

function buildPrompt(args: { front: string; back: string; level: string; count: number; condition: string; example: boolean }) {
  const { front, back, level, count, condition, example } = args;
  const header = TEMPLATE_HEADER.join(",");
  return [
    `단어 암기 앱에 넣을 ${front} 단어 덱을 만들어 줘.`,
    `첨부한 템플릿 파일(${TEMPLATE_FILE_NAME}.xlsx)과 같은 열로 CSV 파일을 만들어 줘.`,
    "",
    "[단어 조건]",
    `- 수준: ${level}`,
    `- 단어 개수: ${count}개`,
    `- 뜻: ${back}로, 자주 쓰는 뜻 1~2개만 짧게`,
    example ? `- 예문: 그 단어가 들어간 짧고 자연스러운 ${front} 예문 1개` : "- 예문: 비워 두기",
    "- 메모: 아래 추가 조건에서 메모에 넣으라는 것만, 없으면 비워 두기",
    "- 같은 단어를 두 번 넣지 않기",
    ...(condition.trim() ? ["", "[추가 조건]", condition.trim()] : []),
    "",
    "[CSV 형식 (꼭 지켜 줘)]",
    `- 첫 줄은 제목 줄: ${header}`,
    "- 둘째 줄부터 한 줄에 단어 하나 (템플릿의 예시 줄은 넣지 않기)",
    "- 쉼표나 큰따옴표가 들어간 칸은 큰따옴표로 감싸기",
    "- UTF-8 인코딩의 .csv 파일로 내려받을 수 있게 만들어 줘",
  ].join("\n");
}

/** 단어덱 만들기 도움말: 레벨 · 개수 · 조건으로 AI에게 줄 CSV 단어 덱 생성 프롬프트를 만든다 */
export function AiPromptDialog({ deck, open, onOpenChange }: { deck: Deck; open: boolean; onOpenChange: (open: boolean) => void }) {
  const id = useId();
  const [level, setLevel] = useState<string>(AI_PROMPT_LEVELS[2].value);
  const [countText, setCountText] = useState(String(AI_PROMPT_COUNT.default));
  const [condition, setCondition] = useState("");
  const [example, setExample] = useState(true);

  const prompt = buildPrompt({
    front: languageLabel(deck.lang_front),
    back: languageLabel(deck.lang_back),
    level: AI_PROMPT_LEVELS.find((item) => item.value === level)?.label ?? "",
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

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(prompt);
      toast.success("프롬프트를 복사했어요.");
    } catch {
      toast.error("복사하지 못했어요. 직접 선택해서 복사해 주세요.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>단어덱 만들기 프롬프트</DialogTitle>
          <DialogDescription>
            &lsquo;템플릿 다운로드&rsquo;로 받은 파일을 프롬프트와 함께 AI에 첨부하고, AI가 만든 CSV 파일을 화면에 첨부하세요.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-level`}>레벨</Label>
            <SimpleSelect id={`${id}-level`} value={level} onValueChange={setLevel} options={AI_PROMPT_LEVELS} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-count`}>단어 개수</Label>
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
            <Label htmlFor={`${id}-example`}>예문 넣기</Label>
            <Switch id={`${id}-example`} checked={example} onCheckedChange={setExample} />
          </div>
          <div className="col-span-2 flex flex-col gap-1.5">
            <Label htmlFor={`${id}-condition`}>조건</Label>
            <Textarea
              id={`${id}-condition`}
              value={condition}
              maxLength={AI_PROMPT_CONDITION_MAX}
              rows={3}
              placeholder="예) 여행 영어 위주, 품사를 메모에, 너무 쉬운 단어는 빼 줘"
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
              <span className="ml-auto text-xs text-ink-muted tabular-nums">
                {formatNumber(condition.length)} / {formatNumber(AI_PROMPT_CONDITION_MAX)}자
              </span>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor={`${id}-prompt`}>프롬프트</Label>
            <Button size="sm" onClick={() => void handleCopy()} data-icon="inline-start">
              <Copy />
              복사하기
            </Button>
          </div>
          <Textarea id={`${id}-prompt`} readOnly value={prompt} rows={13} className="resize-none font-mono text-xs leading-relaxed" />
        </div>
      </DialogContent>
    </Dialog>
  );
}
