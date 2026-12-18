"use client";

import { Folder, Layers, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { useLibrary } from "@/contexts/LibraryContext";
import { SEARCH_DEBOUNCE_MS, SEARCH_LIBRARY_LIMIT, SEARCH_WORD_LIMIT } from "@/lib/constants";
import { searchCards, type CardSearchResult } from "@/lib/data";
import { t } from "@/lib/i18n";

/** 단어 결과는 그 덱 화면의 카드 검색을 단어로 채워 연다 */
function wordHref(card: CardSearchResult) {
  return `/decks/${card.deck_id}?q=${encodeURIComponent(card.front)}`;
}

function ResultGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="py-1">
      <p className="px-2.5 py-1 text-xs font-semibold text-ink-subtle">{label}</p>
      {children}
    </div>
  );
}

function ResultLink({ href, onSelect, children }: { href: string; onSelect: () => void; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      onClick={onSelect}
      className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink outline-none hover:bg-surface-subtle focus-visible:bg-surface-subtle"
    >
      {children}
    </Link>
  );
}

/** 헤더 가운데 검색: 덱 · 폴더는 불러온 목록에서 바로, 단어는 입력을 멈추면 DB에서 찾는다. 1024px 미만은 자리가 없어 숨긴다 */
export function HeaderSearch() {
  const router = useRouter();
  const { decks, folders } = useLibrary();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  // 어떤 검색어의 결과인지 함께 둬서, 입력이 바뀐 뒤 늦게 온 결과를 보여 주지 않는다
  const [words, setWords] = useState<{ query: string; items: CardSearchResult[] } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const q = query.trim();
  const lower = q.toLowerCase();
  const deckResults = q
    ? decks.filter((deck) => deck.title.toLowerCase().includes(lower)).slice(0, SEARCH_LIBRARY_LIMIT)
    : [];
  const folderResults = q
    ? folders.filter((folder) => folder.name.toLowerCase().includes(lower)).slice(0, SEARCH_LIBRARY_LIMIT)
    : [];
  const wordsLoading = q !== "" && words?.query !== q;
  const wordResults = words?.query === q ? words.items : [];
  const deckTitles = useMemo(() => new Map(decks.map((deck) => [deck.id, deck.title])), [decks]);
  const firstHref = deckResults[0]
    ? `/decks/${deckResults[0].id}`
    : folderResults[0]
      ? `/decks?folder=${folderResults[0].id}`
      : wordResults[0]
        ? wordHref(wordResults[0])
        : null;
  const empty = !wordsLoading && deckResults.length + folderResults.length + wordResults.length === 0;

  useEffect(() => {
    if (!q) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      searchCards(q, SEARCH_WORD_LIMIT)
        .then((items) => {
          if (!cancelled) setWords({ query: q, items });
        })
        .catch(() => {
          if (cancelled) return;
          setWords({ query: q, items: [] });
          toast.error(t("단어를 검색하지 못했어요."));
        });
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [q]);

  function reset() {
    setQuery("");
    setOpen(false);
  }

  /** ↑ · ↓ 로 입력창과 결과 사이를 옮겨 다닌다 */
  function moveFocus(step: 1 | -1) {
    const links = [...(panelRef.current?.querySelectorAll<HTMLAnchorElement>("a") ?? [])];
    if (links.length === 0) return;
    const index = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (index === -1) links[0].focus();
    else if (index + step < 0) inputRef.current?.focus();
    else links[Math.min(index + step, links.length - 1)].focus();
  }

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    // 한글 조합 중 Enter · 방향키는 글자 입력에 쓰인다
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") setOpen(false);
    else if (event.key === "ArrowDown" && open && q) {
      event.preventDefault();
      moveFocus(1);
    } else if (event.key === "Enter" && firstHref) {
      event.preventDefault();
      router.push(firstHref);
      reset();
    }
  }

  function handlePanelKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      moveFocus(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Escape") {
      setOpen(false);
      inputRef.current?.focus();
    }
  }

  return (
    <div
      role="search"
      className="relative hidden max-w-xl min-w-0 flex-1 items-center lg:flex"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <Search className="pointer-events-none absolute left-3.5 size-5 text-ink-subtle" aria-hidden />
      <Input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleInputKeyDown}
        placeholder={t("내 덱, 단어, 폴더 검색 (예: 토익, JLPT N1)...")}
        aria-label={t("내 덱, 단어, 폴더 검색")}
        className="h-10 rounded-full border-transparent bg-surface-subtle pr-4 pl-10 text-sm text-ink placeholder:text-ink-subtle focus-visible:border-primary focus-visible:bg-surface focus-visible:ring-2 focus-visible:ring-primary/20"
      />
      {open && q && (
        // 결과를 누를 때 입력창 포커스가 빠져 상자가 먼저 닫히지 않게 한다
        <div
          ref={panelRef}
          aria-label={t("검색 결과")}
          onMouseDown={(event) => event.preventDefault()}
          onKeyDown={handlePanelKeyDown}
          className="absolute top-full right-0 left-0 z-40 mt-2 max-h-[70vh] overflow-y-auto rounded-xl border border-border bg-surface p-1.5 shadow-lg"
        >
          {deckResults.length > 0 && (
            <ResultGroup label={t("덱")}>
              {deckResults.map((deck) => (
                <ResultLink key={deck.id} href={`/decks/${deck.id}`} onSelect={reset}>
                  <Layers className="size-4 shrink-0 text-ink-subtle" aria-hidden />
                  <span className="truncate">{deck.title}</span>
                </ResultLink>
              ))}
            </ResultGroup>
          )}
          {folderResults.length > 0 && (
            <ResultGroup label={t("폴더")}>
              {folderResults.map((folder) => (
                <ResultLink key={folder.id} href={`/decks?folder=${folder.id}`} onSelect={reset}>
                  <Folder className="size-4 shrink-0 text-ink-subtle" aria-hidden />
                  <span className="truncate">{folder.name}</span>
                </ResultLink>
              ))}
            </ResultGroup>
          )}
          {wordsLoading ? (
            <p className="px-2.5 py-2 text-xs text-ink-subtle">{t("단어 찾는 중…")}</p>
          ) : (
            wordResults.length > 0 && (
              <ResultGroup label={t("단어")}>
                {wordResults.map((card) => (
                  <ResultLink key={card.id} href={wordHref(card)} onSelect={reset}>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-semibold">{card.front}</span>
                      <span className="truncate text-xs text-ink-muted">
                        {card.back} · {deckTitles.get(card.deck_id) ?? ""}
                      </span>
                    </span>
                  </ResultLink>
                ))}
              </ResultGroup>
            )
          )}
          {empty && <p className="px-2.5 py-3 text-center text-sm text-ink-muted">{t("검색 결과가 없어요")}</p>}
        </div>
      )}
    </div>
  );
}
