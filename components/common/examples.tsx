"use client";

import { cn } from "cn";
import { Fragment, useMemo, useState } from "react";
import { examplePairs, splitByHeadword } from "@/lib/examples";
import { t } from "@/lib/i18n";

/** 카드 목록용: 첫 예문 한 쌍만 보이고 나머지는 '예문 N개 더보기'로 펼친다 */
export function ExamplePreview({ example }: { example: string | null }) {
  const pairs = useMemo(() => examplePairs(example), [example]);
  const [open, setOpen] = useState(false);
  if (pairs.length === 0) return null;
  const visible = open ? pairs : pairs.slice(0, 1);

  return (
    <div className="mt-1.5 flex flex-col gap-1.5 text-xs text-ink-muted">
      {visible.map((pair, index) => (
        <p key={index} className="break-words whitespace-pre-line">
          {pair.translation ? `${pair.sentence}\n${pair.translation}` : pair.sentence}
        </p>
      ))}
      {pairs.length > 1 && (
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="w-fit font-bold text-primary hover:underline"
        >
          {open ? t("예문 접기") : t("예문 {0}개 더보기", { 0: pairs.length - 1 })}
        </button>
      )}
    </div>
  );
}

/** 예문 속 표제어(변화형 포함)를 강조한다. 원본 HTML 없이 텍스트로만 그린다 */
function Highlighted({ text, headword }: { text: string; headword: string }) {
  const parts = useMemo(() => splitByHeadword(text, headword), [text, headword]);
  return parts.map((part, index) =>
    part.match ? (
      <span key={index} className="text-primary">
        {part.text}
      </span>
    ) : (
      <Fragment key={index}>{part.text}</Fragment>
    ),
  );
}

/** 학습 카드 뒷면용 '예문 N개' 목록: 원문은 굵게(표제어 강조), 번역은 그 아래 작게 */
export function ExampleBlock({ example, headword = "", className }: { example: string | null; headword?: string; className?: string }) {
  const pairs = useMemo(() => examplePairs(example), [example]);
  if (pairs.length === 0) return null;
  return (
    <section className={cn("flex w-full flex-col gap-3.5 border-t border-border pt-5 text-left", className)}>
      <p className="text-xs font-bold text-ink-subtle">{t("예문 {0}개", { 0: pairs.length })}</p>
      <ul className="flex flex-col divide-y divide-border">
        {pairs.map((pair, index) => (
          <li key={index} className="flex flex-col gap-1 py-3.5 first:pt-0 last:pb-0">
            <p className="text-sm font-bold break-words text-ink">
              <Highlighted text={pair.sentence} headword={headword} />
            </p>
            {pair.translation && <p className="text-xs font-medium break-words text-ink-muted">{pair.translation}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
