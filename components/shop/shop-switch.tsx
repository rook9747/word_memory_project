"use client";

import { cn } from "cn";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SHOP_TABS } from "@/lib/constants";

/** 상점 고르기 (보물상자 상점 · 덱 상점) */
export function ShopSwitch() {
  const pathname = usePathname();
  return (
    <nav aria-label="상점 고르기" className="flex items-center rounded-full border border-border bg-surface p-1">
      {SHOP_TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-full px-4 py-1.5 text-xs transition-colors",
              active ? "bg-primary font-extrabold text-on-primary" : "font-bold text-ink-muted hover:text-ink",
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
