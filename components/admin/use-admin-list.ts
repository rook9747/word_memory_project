"use client";

import { useCallback, useEffect, useState } from "react";

/** 관리자 화면 목록 불러오기: 로딩(null) · 실패 · 다시 시도 */
export function useAdminList<T>(load: () => Promise<T[]>) {
  const [rows, setRows] = useState<T[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    load().then(
      (data) => active && setRows(data),
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
  }, [load, attempt]);

  const retry = useCallback(() => {
    setFailed(false);
    setRows(null);
    setAttempt((value) => value + 1);
  }, []);

  return { rows, setRows, failed, retry };
}
