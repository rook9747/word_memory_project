-- 일일 목표: 오늘(Asia/Seoul) FSRS 복습 수가 reward_config.daily_goal_cards에 닿으면 하루 한 번 코인·XP를 준다.
-- 복습 저장과 같은 트랜잭션에서 판정하려고 submit_review에 넣는다(시그니처 그대로, 결과에 goal_coins·goal_xp 추가).
create or replace function public.submit_review(
  p_card_id uuid,
  p_rating integer,
  p_mode text,
  p_response_ms integer,
  p_next_state jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_deck_id uuid;
  v_prev public.card_states%rowtype;
  v_has_prev boolean;
  v_was_due boolean;
  v_cfg public.reward_config%rowtype;
  v_card_count integer;
  v_day_count integer;
  v_coin integer := 0;
  v_xp integer := 0;
  v_skip text;
  v_streak integer;
  v_today_reviews integer;
  v_goal_coin integer := 0;
  v_goal_xp integer := 0;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_rating is null or p_rating not between 1 and 4 then
    raise exception 'invalid rating' using errcode = '22023';
  end if;
  if p_mode is null or p_mode not in ('flashcards', 'review', 'write', 'spell', 'test', 'match') then
    raise exception 'invalid mode' using errcode = '22023';
  end if;
  if p_next_state is null or not (p_next_state ?& array[
    'due', 'stability', 'difficulty', 'scheduled_days', 'learning_steps', 'reps', 'lapses', 'state'
  ]) then
    raise exception 'invalid next_state' using errcode = '22023';
  end if;

  select c.deck_id into v_deck_id
  from public.cards c join public.decks d on d.id = c.deck_id
  where c.id = p_card_id and d.owner_id = v_uid;
  if not found then
    raise exception 'card not found' using errcode = 'P0002';
  end if;

  -- 같은 사용자의 동시 요청이 상한 검사를 함께 통과하지 않도록 사용자 단위로 직렬화
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 0));

  -- ① 갱신 전 상태로 기한 도래 여부 판정 (기록이 없는 신규 카드는 기한 도래로 본다)
  select * into v_prev from public.card_states
  where user_id = v_uid and card_id = p_card_id
  for update;
  v_has_prev := found;
  v_was_due := (not v_has_prev) or v_prev.due <= v_now;

  -- ② 복습 기록
  insert into public.review_logs (user_id, card_id, deck_id, rating, mode, response_ms, state, reviewed_at, review_date)
  values (v_uid, p_card_id, v_deck_id, p_rating, p_mode, greatest(coalesce(p_response_ms, 0), 0),
          case when v_has_prev then v_prev.state else 0 end, v_now, v_today);

  -- ③ 학습 상태 갱신 (별표는 유지)
  insert into public.card_states (
    user_id, card_id, due, stability, difficulty, scheduled_days, learning_steps, reps, lapses, state, last_review, starred
  ) values (
    v_uid, p_card_id,
    (p_next_state ->> 'due')::timestamptz,
    (p_next_state ->> 'stability')::double precision,
    (p_next_state ->> 'difficulty')::double precision,
    (p_next_state ->> 'scheduled_days')::integer,
    (p_next_state ->> 'learning_steps')::integer,
    (p_next_state ->> 'reps')::integer,
    (p_next_state ->> 'lapses')::integer,
    (p_next_state ->> 'state')::smallint,
    coalesce((p_next_state ->> 'last_review')::timestamptz, v_now),
    case when v_has_prev then v_prev.starred else false end
  )
  on conflict (user_id, card_id) do update set
    due = excluded.due,
    stability = excluded.stability,
    difficulty = excluded.difficulty,
    scheduled_days = excluded.scheduled_days,
    learning_steps = excluded.learning_steps,
    reps = excluded.reps,
    lapses = excluded.lapses,
    state = excluded.state,
    last_review = excluded.last_review;

  -- 스트릭: 오늘 첫 학습이면 어제 학습 여부로 이어가거나 1로 시작
  update public.profiles set
    streak = case
      when last_study_date = v_today then streak
      when last_study_date = v_today - 1 then streak + 1
      else 1
    end,
    last_study_date = v_today
  where id = v_uid
  returning streak into v_streak;

  -- ④ 보상 조건 검사
  select * into v_cfg from public.reward_config where id;

  if not v_was_due then
    v_skip := 'not_due';
  elsif coalesce(p_response_ms, 0) < v_cfg.min_response_ms then
    v_skip := 'too_fast';
  else
    select count(*) into v_card_count from public.wallet_transactions
    where user_id = v_uid and reason = 'review' and currency = 'coin'
      and ref_id = p_card_id and tx_date = v_today;

    select count(*) into v_day_count from public.wallet_transactions
    where user_id = v_uid and reason = 'review' and currency = 'coin' and tx_date = v_today;

    if v_card_count >= v_cfg.review_card_daily_cap then
      v_skip := 'card_daily_cap';
    elsif v_day_count >= v_cfg.review_daily_cap then
      v_skip := 'daily_cap';
    else
      v_coin := v_cfg.review_coin;
      v_xp := v_cfg.review_xp;
      insert into public.wallet_transactions (user_id, amount, currency, reason, ref_id, created_at, tx_date)
      values (v_uid, v_coin, 'coin', 'review', p_card_id, v_now, v_today),
             (v_uid, v_xp, 'xp', 'review', p_card_id, v_now, v_today);
      update public.profiles set coins = coins + v_coin, xp = xp + v_xp where id = v_uid;
    end if;
  end if;

  -- ⑤ 일일 목표: 오늘 아직 받지 않았고 오늘 복습 수(방금 저장한 것 포함)가 목표에 닿으면 한 번 지급
  if not exists (
    select 1 from public.wallet_transactions
    where user_id = v_uid and reason = 'daily_goal' and currency = 'coin' and tx_date = v_today
  ) then
    select count(*) into v_today_reviews from public.review_logs
    where user_id = v_uid and review_date = v_today;
    if v_today_reviews >= v_cfg.daily_goal_cards then
      v_goal_coin := v_cfg.daily_goal_coin;
      v_goal_xp := v_cfg.daily_goal_xp;
      insert into public.wallet_transactions (user_id, amount, currency, reason, ref_id, created_at, tx_date)
      values (v_uid, v_goal_coin, 'coin', 'daily_goal', null, v_now, v_today),
             (v_uid, v_goal_xp, 'xp', 'daily_goal', null, v_now, v_today);
      update public.profiles set coins = coins + v_goal_coin, xp = xp + v_goal_xp where id = v_uid;
    end if;
  end if;

  return jsonb_build_object(
    'was_due', v_was_due,
    'rewarded', v_coin > 0 or v_xp > 0,
    'coins', v_coin,
    'xp', v_xp,
    'skip_reason', v_skip,
    'streak', v_streak,
    'goal_coins', v_goal_coin,
    'goal_xp', v_goal_xp
  );
end;
$$;

revoke execute on function public.submit_review(uuid, integer, text, integer, jsonb) from public, anon;
grant execute on function public.submit_review(uuid, integer, text, integer, jsonb) to authenticated;
grant select on table public.review_logs, public.wallet_transactions, public.reward_config to anon, authenticated;
