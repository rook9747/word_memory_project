"use client";

import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLibrary } from "@/contexts/LibraryContext";
import { t } from "@/lib/i18n";

/** 브레드크럼 줄 오른쪽: 내 덱 목록에서 골라 그 덱 화면으로 이동 */
export function DeckSwitcher({ currentId }: { currentId?: string }) {
  const { decks } = useLibrary();
  const router = useRouter();
  if (decks.length === 0) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" data-icon="inline-end" />}>
        {t("다른 덱으로 이동")}
        <ChevronDown />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuRadioGroup
          value={currentId ?? ""}
          onValueChange={(value) => {
            if (value !== currentId) router.push(`/decks/${String(value)}`);
          }}
        >
          {decks.map((deck) => (
            <DropdownMenuRadioItem key={deck.id} value={deck.id} closeOnClick>
              <span className="truncate">{deck.title}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
