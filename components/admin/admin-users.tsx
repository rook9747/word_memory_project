"use client";

import { Coins, Gift, LoaderCircle, Search, Sparkles, Users } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { toast } from "sonner";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/page-state";
import { SimpleSelect } from "@/components/common/simple-select";
import { ProfileIcon } from "@/components/profile/profile-icon";
import { TierBadge } from "@/components/rank/tier-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { ADMIN_GRANT_MANY_MAX, ADMIN_GRANT_MAX, ADMIN_GRANT_MEMO_MAX, ADMIN_USER_SORTS, NICKNAME_FALLBACK } from "@/lib/constants";
import { adminGrant, adminGrantMany, loadAdminUsers, toUserMessage } from "@/lib/data";
import { formatNumber } from "@/lib/format";
import type { AdminUser } from "@/lib/types";
import { ADMIN_DATE_FORMAT, signedNumber } from "./admin-format";
import { AdminWalletDialog } from "./admin-wallet-dialog";
import { useAdminList } from "./use-admin-list";

type Sort = (typeof ADMIN_USER_SORTS)[number]["value"];

const SORTERS: Record<Sort, (a: AdminUser, b: AdminUser) => number> = {
  created: (a, b) => b.created_at.localeCompare(a.created_at),
  xp: (a, b) => b.xp - a.xp,
  coins: (a, b) => b.coins - a.coins,
};

/** 입력값 → 정수 (빈칸은 0, 숫자가 아니면 NaN) */
function toInt(value: string): number {
  if (value.trim() === "") return 0;
  const number = Number(value);
  return Number.isInteger(number) ? number : NaN;
}

/** 관리자 화면 '사용자' 탭: 구글 가입자 목록 · 검색 · 정렬 · 코인/XP 지급(한 명 · 여러 명) · 내역 */
export function AdminUsers() {
  const { rows: users, setRows, failed, retry } = useAdminList(loadAdminUsers);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("created");
  const [targets, setTargets] = useState<AdminUser[] | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [walletUser, setWalletUser] = useState<AdminUser | null>(null);

  const shown = useMemo(() => {
    if (!users) return [];
    const q = query.trim().toLowerCase();
    const filtered = q
      ? users.filter((u) => [u.nickname, u.name, u.email].some((text) => text.toLowerCase().includes(q)))
      : users;
    return [...filtered].sort(SORTERS[sort]);
  }, [users, query, sort]);

  const shownSelected = shown.filter((user) => selected.has(user.id)).length;
  const allShownSelected = shown.length > 0 && shownSelected === shown.length;
  const selectedUsers = users ? users.filter((user) => selected.has(user.id)) : [];

  function toggle(id: string, on: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function toggleShown(on: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const user of shown) {
        if (on) next.add(user.id);
        else next.delete(user.id);
      }
      return next;
    });
  }

  if (failed) return <ErrorState onRetry={retry} />;
  if (users === null) return <LoadingState />;
  if (users.length === 0) return <EmptyState icon={Users} title="아직 구글로 가입한 사람이 없어요" />;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="닉네임 · 이름 · 이메일로 찾기"
            aria-label="사용자 찾기"
            className="h-10 rounded-xl pl-9"
          />
        </div>
        <SimpleSelect
          value={sort}
          onValueChange={(value) => setSort(value as Sort)}
          options={ADMIN_USER_SORTS}
          aria-label="정렬"
          className="sm:w-32"
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-xs text-ink-muted">
          <Checkbox
            checked={allShownSelected}
            indeterminate={shownSelected > 0 && !allShownSelected}
            onCheckedChange={(checked) => toggleShown(checked === true)}
            disabled={shown.length === 0}
            aria-label="보이는 사람 모두 선택"
          />
          구글 가입자 {formatNumber(users.length)}명{query.trim() && ` 중 ${formatNumber(shown.length)}명`}
          {selected.size > 0 && ` · ${formatNumber(selected.size)}명 선택`}
        </label>
        {selected.size > 0 && (
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
              선택 해제
            </Button>
            <Button size="sm" onClick={() => setTargets(selectedUsers)} data-icon="inline-start">
              <Gift className="size-4" />
              선택한 {formatNumber(selected.size)}명에게 지급
            </Button>
          </div>
        )}
      </div>

      {shown.length === 0 ? (
        <EmptyState icon={Search} title="찾는 사람이 없어요" />
      ) : (
        <ul className="flex flex-col gap-2">
          {shown.map((user) => (
            <li key={user.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Checkbox
                  checked={selected.has(user.id)}
                  onCheckedChange={(checked) => toggle(user.id, checked === true)}
                  aria-label={`${user.nickname || NICKNAME_FALLBACK} 선택`}
                />
                <button
                  type="button"
                  onClick={() => setWalletUser(user)}
                  title="코인 · XP 내역 보기"
                  className="-m-1 flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-left hover:bg-surface-subtle focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  <ProfileIcon icon={user.icon} className="size-11 shrink-0" />
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-bold text-ink">{user.nickname || NICKNAME_FALLBACK}</span>
                      <TierBadge xp={user.xp} />
                    </div>
                    <span className="truncate text-xs text-ink-muted">
                      {user.name && `${user.name} · `}
                      {user.email}
                    </span>
                    <span className="text-xs text-ink-muted tabular-nums">
                      가입 {ADMIN_DATE_FORMAT.format(new Date(user.created_at))}
                      {user.last_sign_in_at && ` · 최근 접속 ${ADMIN_DATE_FORMAT.format(new Date(user.last_sign_in_at))}`}
                    </span>
                  </div>
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums">
                <span className="inline-flex items-center gap-1 rounded-full bg-coin-soft px-2 py-1 text-coin-ink">
                  <Coins className="size-3.5" aria-hidden />
                  {formatNumber(user.coins)}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-xp-soft px-2 py-1 text-xp-ink">
                  <Sparkles className="size-3.5" aria-hidden />
                  {formatNumber(user.xp)} XP
                </span>
                <span className="rounded-full bg-surface-subtle px-2 py-1 text-ink-muted">연속 {formatNumber(user.streak)}일</span>
                <span className="rounded-full bg-surface-subtle px-2 py-1 text-ink-muted">덱 {formatNumber(user.deck_count)}</span>
                <Button size="sm" variant="outline" onClick={() => setTargets([user])} data-icon="inline-start">
                  <Gift className="size-4" />
                  지급
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <GrantDialog
        users={targets}
        onClose={() => setTargets(null)}
        onGranted={(id, coins, xp) =>
          setRows((rows) => rows && rows.map((row) => (row.id === id ? { ...row, coins, xp } : row)))
        }
        onGrantedMany={() => {
          setSelected(new Set());
          retry();
        }}
      />
      <AdminWalletDialog user={walletUser} onClose={() => setWalletUser(null)} />
    </div>
  );
}

function GrantDialog({
  users,
  onClose,
  onGranted,
  onGrantedMany,
}: {
  /** 한 명이면 지급 결과로 그 줄만 고치고, 여러 명이면 목록을 다시 불러온다 */
  users: AdminUser[] | null;
  onClose: () => void;
  onGranted: (id: string, coins: number, xp: number) => void;
  onGrantedMany: () => void;
}) {
  const user = users?.length === 1 ? users[0] : null;
  const many = users !== null && users.length > 1;
  const { user: me, refreshProfile } = useAuth();
  const id = useId();
  const [coins, setCoins] = useState("");
  const [xp, setXp] = useState("");
  const [memo, setMemo] = useState("");
  const [saving, setSaving] = useState(false);

  const coinValue = toInt(coins);
  const xpValue = toInt(xp);
  const inRange = (value: number) => Number.isInteger(value) && Math.abs(value) <= ADMIN_GRANT_MAX;
  const valid =
    inRange(coinValue) &&
    inRange(xpValue) &&
    (coinValue !== 0 || xpValue !== 0) &&
    memo.trim().length > 0 &&
    (users?.length ?? 0) <= ADMIN_GRANT_MANY_MAX;

  function close() {
    if (saving) return;
    setCoins("");
    setXp("");
    setMemo("");
    onClose();
  }

  async function submit() {
    if (!users || users.length === 0 || !valid || saving) return;
    setSaving(true);
    try {
      const parts = [coinValue && `코인 ${signedNumber(coinValue)}`, xpValue && `XP ${signedNumber(xpValue)}`].filter(Boolean);
      if (user) {
        const result = await adminGrant(user.id, coinValue, xpValue, memo.trim());
        onGranted(user.id, result.coins, result.xp);
        toast.success(`${user.nickname || NICKNAME_FALLBACK}님에게 ${parts.join(" · ")}`);
      } else {
        const count = await adminGrantMany(users.map((u) => u.id), coinValue, xpValue, memo.trim());
        onGrantedMany();
        toast.success(`${formatNumber(count)}명에게 ${parts.join(" · ")}`);
      }
      if (users.some((u) => u.id === me?.id)) void refreshProfile();
      setSaving(false);
      setCoins("");
      setXp("");
      setMemo("");
      onClose();
    } catch (error) {
      toast.error(toUserMessage(error, "지급하지 못했어요."));
      setSaving(false);
    }
  }

  return (
    <Dialog open={users !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>코인 · XP 지급</DialogTitle>
          <DialogDescription>
            {user && `${user.nickname || NICKNAME_FALLBACK} · 지금 코인 ${formatNumber(user.coins)} · XP ${formatNumber(user.xp)}`}
            {many && `선택한 ${formatNumber(users.length)}명에게 같은 양을 줘요. 한 명이라도 실패하면 아무에게도 주지 않아요.`}
            <br />
            음수를 넣으면 회수해요.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${id}-coins`}>코인</Label>
              <Input
                id={`${id}-coins`}
                type="number"
                inputMode="numeric"
                step={1}
                value={coins}
                onChange={(event) => setCoins(event.target.value)}
                placeholder="0"
                className="h-10 rounded-xl"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${id}-xp`}>XP</Label>
              <Input
                id={`${id}-xp`}
                type="number"
                inputMode="numeric"
                step={1}
                value={xp}
                onChange={(event) => setXp(event.target.value)}
                placeholder="0"
                className="h-10 rounded-xl"
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-memo`}>사유</Label>
            <Input
              id={`${id}-memo`}
              value={memo}
              maxLength={ADMIN_GRANT_MEMO_MAX}
              onChange={(event) => setMemo(event.target.value)}
              placeholder="예: 이벤트 보상"
              className="h-10 rounded-xl"
            />
            <span className="self-end text-xs text-ink-muted tabular-nums">
              {memo.length} / {ADMIN_GRANT_MEMO_MAX}
            </span>
          </div>
          {(users?.length ?? 0) > ADMIN_GRANT_MANY_MAX && (
            <p className="text-xs font-semibold text-destructive">한 번에 {formatNumber(ADMIN_GRANT_MANY_MAX)}명까지 지급할 수 있어요.</p>
          )}
          {(!inRange(coinValue) || !inRange(xpValue)) && (
            <p className="text-xs font-semibold text-destructive">정수로, 한 번에 ±{formatNumber(ADMIN_GRANT_MAX)}까지 넣을 수 있어요.</p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={close} disabled={saving}>
              취소
            </Button>
            <Button type="submit" disabled={!valid || saving} data-icon="inline-start">
              {saving ? <LoaderCircle className="size-4 animate-spin" /> : <Gift className="size-4" />}
              지급
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
