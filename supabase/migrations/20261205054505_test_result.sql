-- Test(객관식 시험) 결과 저장 · 보상

-- 이보다 문제가 적은 시험은 보상에서 뺀다
alter table public.reward_config
  add column test_min_questions integer not null default 10;

-- Test 한 번 저장. 문제 수·정답률·풀이 시간·하루 상한을 차례로 보고 코인·XP를 준다.
create or replace function public.save_test_result(
  p_deck_id uuid,
  p_correct integer,
  p_total integer,
  p_duration_s integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_cfg public.reward_config;
  v_card_count integer;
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
  if p_total is null or p_total < 1 or p_total > v_card_count
     or p_correct is null or p_correct < 0 or p_correct > p_total then
    raise exception 'invalid score' using errcode = '22023';
  end if;
  if p_duration_s is null or p_duration_s < 0 or p_duration_s > 86400 then
    raise exception 'invalid duration' using errcode = '22023';
  end if;

  -- 같은 사용자의 저장이 겹쳐도 하루 상한을 차례로 판단한다
  perform 1 from public.profiles where id = v_uid for update;
  select * into v_cfg from public.reward_config where id;

  insert into public.study_sessions (user_id, deck_id, mode, correct, total, duration_s, started_at)
  values (v_uid, p_deck_id, 'test', p_correct, p_total, p_duration_s, v_now - make_interval(secs => p_duration_s))
  returning id into v_id;

  if p_total < v_cfg.test_min_questions then
    v_skip := 'few_questions';
  elsif p_correct::numeric / p_total < v_cfg.test_min_accuracy then
    v_skip := 'low_accuracy';
  elsif p_duration_s::bigint * 1000 < p_total::bigint * v_cfg.min_response_ms then
    v_skip := 'too_fast';
  else
    select count(*) into v_day_count from public.wallet_transactions
    where user_id = v_uid and reason = 'test' and currency = 'coin' and tx_date = v_today;
    if v_day_count >= v_cfg.test_daily_cap then
      v_skip := 'daily_cap';
    else
      v_coin := v_cfg.test_coin;
      v_xp := v_cfg.test_xp;
      insert into public.wallet_transactions (user_id, amount, currency, reason, ref_id, created_at, tx_date)
      values (v_uid, v_coin, 'coin', 'test', v_id, v_now, v_today),
             (v_uid, v_xp, 'xp', 'test', v_id, v_now, v_today);
      update public.profiles set coins = coins + v_coin, xp = xp + v_xp where id = v_uid;
    end if;
  end if;

  return jsonb_build_object(
    'coins', v_coin,
    'xp', v_xp,
    'skip_reason', v_skip,
    'min_questions', v_cfg.test_min_questions,
    'min_accuracy', v_cfg.test_min_accuracy
  );
end;
$$;

revoke execute on function public.save_test_result(uuid, integer, integer, integer) from public, anon;
grant execute on function public.save_test_result(uuid, integer, integer, integer) to authenticated;
grant select on table public.study_sessions, public.reward_config to anon, authenticated;
