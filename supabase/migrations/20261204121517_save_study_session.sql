-- 쓰기·받아쓰기 완료 세션 1행 저장. study_sessions는 직접 쓰기를 막아 두었으므로 이 함수로만 넣는다.
-- 시작 시각은 끝난 시각에서 걸린 시간을 빼서 정한다.
create or replace function public.save_study_session(
  p_deck_id uuid,
  p_mode text,
  p_correct integer,
  p_total integer,
  p_duration_s integer
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_card_count integer;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_mode is null or p_mode not in ('write', 'spell') then
    raise exception 'invalid mode' using errcode = '22023';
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

  insert into public.study_sessions (user_id, deck_id, mode, correct, total, duration_s, started_at)
  values (v_uid, p_deck_id, p_mode, p_correct, p_total, p_duration_s, now() - make_interval(secs => p_duration_s))
  returning id into v_id;

  return v_id;
end;
$$;

revoke execute on function public.save_study_session(uuid, text, integer, integer, integer) from public, anon;
grant execute on function public.save_study_session(uuid, text, integer, integer, integer) to authenticated;
