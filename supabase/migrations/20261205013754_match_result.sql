-- Match(짝맞추기 타임어택) 결과 저장 · 덱별 최고 기록 · 기록 경신 보상

-- 기록을 0.1초 단위로 비교하려고 걸린 시간을 ms로도 둔다 (Match만 채운다)
alter table public.study_sessions
  add column duration_ms integer check (duration_ms >= 0);

-- 이보다 빨리 끝낸 판은 기록·보상에서 뺀다 (6쌍 기준)
alter table public.reward_config
  add column match_min_ms integer not null default 3000;

-- Match 한 판 저장. 6쌍으로 끝낸 판만 덱별 최고 기록과 비교하고,
-- 이전 기록을 깨면 하루 상한 안에서 코인·XP를 준다 (첫 기록은 보상 없음).
create or replace function public.save_match_result(
  p_deck_id uuid,
  p_pairs integer,
  p_duration_ms integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c_record_pairs constant integer := 6;  -- lib/constants.ts MATCH_PAIRS와 같은 값
  c_min_pairs constant integer := 2;     -- lib/constants.ts MATCH_MIN_PAIRS와 같은 값
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_cfg public.reward_config;
  v_card_count integer;
  v_prev_best integer;
  v_is_record boolean := false;
  v_day_count integer;
  v_coin integer := 0;
  v_xp integer := 0;
  v_skip text;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if not exists (select 1 from public.decks d where d.id = p_deck_id and d.owner_id = v_uid) then
    raise exception 'deck not found' using errcode = 'P0002';
  end if;
  select count(*) into v_card_count from public.cards c where c.deck_id = p_deck_id;
  if p_pairs is null or p_pairs < c_min_pairs or p_pairs > c_record_pairs or p_pairs > v_card_count then
    raise exception 'invalid pairs' using errcode = '22023';
  end if;
  if p_duration_ms is null or p_duration_ms < 0 or p_duration_ms > 86400000 then
    raise exception 'invalid duration' using errcode = '22023';
  end if;

  -- 같은 사용자의 저장이 겹쳐도 기록 비교·하루 상한을 차례로 판단한다
  perform 1 from public.profiles where id = v_uid for update;
  select * into v_cfg from public.reward_config where id;

  if p_pairs = c_record_pairs then
    select min(s.duration_ms) into v_prev_best
    from public.study_sessions s
    where s.user_id = v_uid and s.deck_id = p_deck_id and s.mode = 'match'
      and s.total = c_record_pairs and s.duration_ms >= v_cfg.match_min_ms;
  end if;

  insert into public.study_sessions (user_id, deck_id, mode, correct, total, duration_s, duration_ms, started_at)
  values (v_uid, p_deck_id, 'match', p_pairs, p_pairs, round(p_duration_ms / 1000.0)::integer, p_duration_ms,
          v_now - make_interval(secs => p_duration_ms / 1000.0))
  returning id into v_id;

  if p_pairs <> c_record_pairs then
    v_skip := 'practice';
  elsif p_duration_ms < v_cfg.match_min_ms then
    v_skip := 'too_fast';
  elsif v_prev_best is not null and p_duration_ms >= v_prev_best then
    v_skip := 'not_record';
  else
    v_is_record := true;
    if v_prev_best is null then
      v_skip := 'first_record';
    else
      select count(*) into v_day_count from public.wallet_transactions
      where user_id = v_uid and reason = 'match' and currency = 'coin' and tx_date = v_today;
      if v_day_count >= v_cfg.match_daily_cap then
        v_skip := 'daily_cap';
      else
        v_coin := v_cfg.match_coin;
        v_xp := v_cfg.match_xp;
        insert into public.wallet_transactions (user_id, amount, currency, reason, ref_id, created_at, tx_date)
        values (v_uid, v_coin, 'coin', 'match', v_id, v_now, v_today),
               (v_uid, v_xp, 'xp', 'match', v_id, v_now, v_today);
        update public.profiles set coins = coins + v_coin, xp = xp + v_xp where id = v_uid;
      end if;
    end if;
  end if;

  return jsonb_build_object(
    'is_record', v_is_record,
    'previous_best_ms', v_prev_best,
    'best_ms', case
      when p_pairs <> c_record_pairs then null
      when v_is_record then p_duration_ms
      else v_prev_best
    end,
    'coins', v_coin,
    'xp', v_xp,
    'skip_reason', v_skip
  );
end;
$$;

revoke execute on function public.save_match_result(uuid, integer, integer) from public, anon;
grant execute on function public.save_match_result(uuid, integer, integer) to authenticated;
grant select on table public.study_sessions, public.reward_config to anon, authenticated;
