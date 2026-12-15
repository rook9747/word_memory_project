"use client";

import { useCallback, useEffect, useState } from "react";
import { loadAvatarCatalog, type AvatarCatalog } from "@/lib/data";

/** 캐릭터 화면용 캐릭터 · 상자 · 가진 캐릭터. 뽑은 뒤에는 addOwned로 바로 반영한다 */
export function useAvatarCatalog() {
  const [catalog, setCatalog] = useState<AvatarCatalog | null>(null);
  const [error, setError] = useState(false);

  // 처음 불러오기: 결과가 온 뒤에만 상태를 바꾼다 (화면을 떠났으면 버림)
  useEffect(() => {
    let active = true;
    loadAvatarCatalog().then(
      (next) => active && setCatalog(next),
      () => active && setError(true),
    );
    return () => {
      active = false;
    };
  }, []);

  const load = useCallback(async () => {
    setError(false);
    try {
      setCatalog(await loadAvatarCatalog());
    } catch {
      setError(true);
    }
  }, []);

  const addOwned = useCallback((itemId: string) => {
    setCatalog((prev) => (prev ? { ...prev, owned: new Set(prev.owned).add(itemId) } : prev));
  }, []);

  return { catalog, loading: !catalog && !error, error, reload: load, addOwned };
}
