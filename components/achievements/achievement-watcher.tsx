"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";

/** 화면을 옮길 때마다 업적을 다시 세어 새로 달성한 것을 알린다 (덱 만들기 · 뽑기 등 따로 알리지 않는 행동용) */
export function AchievementWatcher() {
  const pathname = usePathname();
  const { user, checkAchievements } = useAuth();
  const userId = user?.id ?? null;

  useEffect(() => {
    if (userId) checkAchievements();
  }, [pathname, userId, checkAchievements]);

  return null;
}
