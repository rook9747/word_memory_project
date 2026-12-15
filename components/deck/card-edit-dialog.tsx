"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toUserMessage, updateCard } from "@/lib/data";
import { normalizeFront } from "@/lib/import/parse";
import type { CardRow } from "@/lib/types";

/** 카드 수정 (덱 상세·학습 중 모두 사용) */
export function CardEditDialog({
  card,
  onOpenChange,
  onSaved,
}: {
  card: CardRow | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (card: CardRow) => void;
}) {
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [example, setExample] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  // 고칠 카드가 바뀌면 그 카드 내용으로 칸을 채운다 (effect 대신 렌더 중에 맞춰 한 번 더 그리지 않게)
  const [shownCard, setShownCard] = useState<CardRow | null>(null);
  if (card !== shownCard) {
    setShownCard(card);
    if (card) {
      setFront(card.front);
      setBack(card.back);
      setExample(card.example ?? "");
      setNote(card.note ?? "");
    }
  }

  const valid = normalizeFront(front).length > 0 && back.trim().length > 0;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!card || !valid) return;
    setBusy(true);
    try {
      const saved = await updateCard(card.id, {
        front: normalizeFront(front),
        back: back.trim(),
        example: example.trim() || null,
        note: note.trim() || null,
      });
      onSaved(saved);
      toast.success("카드를 수정했어요.");
      onOpenChange(false);
    } catch (error) {
      toast.error(toUserMessage(error, "카드를 저장하지 못했어요."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={card !== null} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>카드 수정</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="card-front">단어</Label>
            <Input
              id="card-front"
              value={front}
              maxLength={500}
              required
              onChange={(e) => setFront(e.target.value)}
              className="h-10 rounded-xl"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="card-back">뜻</Label>
            <Textarea id="card-back" value={back} maxLength={2000} required onChange={(e) => setBack(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="card-example">예문 (선택)</Label>
            <Textarea id="card-example" value={example} maxLength={2000} onChange={(e) => setExample(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="card-note">메모 (선택)</Label>
            <Input
              id="card-note"
              value={note}
              maxLength={2000}
              onChange={(e) => setNote(e.target.value)}
              className="h-10 rounded-xl"
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={busy || !valid}>
              {busy ? "저장 중…" : "저장"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
