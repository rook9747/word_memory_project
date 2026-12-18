"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { addCard, toUserMessage } from "@/lib/data";
import { normalizeFront } from "@/lib/import/parse";
import { t } from "@/lib/i18n";

/** 화면에서 한 장씩 입력 */
export function ManualCardForm({
  deckId,
  existingFronts,
  nextPosition,
  onAdded,
}: {
  deckId: string;
  existingFronts: ReadonlySet<string>;
  nextPosition: number;
  onAdded: () => Promise<void>;
}) {
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [example, setExample] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const frontRef = useRef<HTMLInputElement>(null);

  const normalized = normalizeFront(front);
  const duplicate = normalized.length > 0 && existingFronts.has(normalized);
  const valid = normalized.length > 0 && back.trim().length > 0 && !duplicate;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!valid) return;
    setBusy(true);
    try {
      await addCard(
        deckId,
        { front: normalized, back: back.trim(), example: example.trim() || null, note: note.trim() || null },
        nextPosition,
      );
      await onAdded();
      toast.success(t("'{0}'를 추가했어요.", { 0: normalized }));
      setFront("");
      setBack("");
      setExample("");
      setNote("");
      frontRef.current?.focus();
    } catch (error) {
      toast.error(toUserMessage(error, t("카드를 추가하지 못했어요.")));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="manual-front">{t("단어")}</Label>
          <Input
            ref={frontRef}
            id="manual-front"
            value={front}
            maxLength={500}
            required
            onChange={(e) => setFront(e.target.value)}
            aria-invalid={duplicate}
            className="h-10 rounded-xl"
          />
          {duplicate && <p className="text-xs font-semibold text-destructive">{t("이미 이 덱에 있는 단어예요.")}</p>}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="manual-back">{t("뜻")}</Label>
          <Input
            id="manual-back"
            value={back}
            maxLength={2000}
            required
            onChange={(e) => setBack(e.target.value)}
            className="h-10 rounded-xl"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="manual-example">{t("예문 (선택)")}</Label>
          <Textarea id="manual-example" value={example} maxLength={2000} onChange={(e) => setExample(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="manual-note">{t("메모 (선택)")}</Label>
          <Textarea id="manual-note" value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} />
        </div>
      </div>
      <Button type="submit" className="self-end" disabled={busy || !valid}>
        {busy ? t("추가 중…") : t("카드 추가")}
      </Button>
    </form>
  );
}
