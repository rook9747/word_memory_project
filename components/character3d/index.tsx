"use client";

import { LoaderCircle } from "lucide-react";
import dynamic from "next/dynamic";
import { t } from "@/lib/i18n";

export type { RevealPhase } from "@/lib/reveal-timeline";

/** 3D 캐릭터(three.js)는 무거워서 보이는 화면에서만 따로 받는다. 감싼 요소를 정사각형으로 채운다 */
export const Character3D = dynamic(() => import("@/components/character3d/character-3d"), {
  ssr: false,
  loading: () => (
    <div className="flex size-full items-center justify-center" role="status">
      <LoaderCircle className="size-6 animate-spin text-primary" aria-hidden />
      <span className="sr-only">{t("캐릭터 불러오는 중")}</span>
    </div>
  ),
});
