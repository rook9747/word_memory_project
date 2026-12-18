"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLibrary } from "@/contexts/LibraryContext";
import { createFolder, renameFolder, toUserMessage } from "@/lib/data";
import type { Folder } from "@/lib/types";
import { t } from "@/lib/i18n";

/** 폴더 만들기·이름 바꾸기 */
export function FolderFormDialog({
  open,
  onOpenChange,
  folder,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  folder?: Folder | null;
  /** 새로 만든 폴더를 받아 이어서 처리할 때 (예: 덱을 바로 넣기) */
  onCreated?: (folder: Folder) => Promise<void> | void;
}) {
  const { reload } = useLibrary();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  // 열 때(또는 열린 채 폴더가 바뀔 때) 이름 칸을 채운다 (effect 대신 렌더 중에 맞춘다)
  const [shown, setShown] = useState({ open: false, folder });
  if (shown.open !== open || shown.folder !== folder) {
    setShown({ open, folder });
    if (open) setName(folder?.name ?? "");
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      if (folder) {
        await renameFolder(folder.id, name);
        await reload();
        toast.success(t("폴더 이름을 바꿨어요."));
      } else {
        const created = await createFolder(name);
        if (onCreated) await onCreated(created);
        else {
          await reload();
          toast.success(t("폴더를 만들었어요."));
        }
      }
      onOpenChange(false);
    } catch (error) {
      toast.error(toUserMessage(error, t("폴더를 저장하지 못했어요.")));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{folder ? t("폴더 이름 바꾸기") : t("새 폴더 만들기")}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="folder-name">{t("폴더 이름")}</Label>
            <Input
              id="folder-name"
              value={name}
              maxLength={50}
              required
              autoFocus
              onChange={(e) => setName(e.target.value)}
              placeholder={t("예: 2026 토익 고득점")}
              className="h-10 rounded-xl"
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={busy || !name.trim()}>
              {busy ? t("저장 중…") : t("저장")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
