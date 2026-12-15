-- 내 덱 목록 순서: 작을수록 위. 기존 덱과 새 덱은 0이라 같은 값끼리는 최근에 만든 덱이 위에 온다
alter table public.decks
  add column position integer not null default 0;

comment on column public.decks.position is '내 덱 목록 순서 (작을수록 위, 같으면 최근에 만든 덱이 위). reorder_decks로만 바꾼다';

-- 내 덱 순서를 한 번에 저장한다: 배열 순서대로 1, 2, 3 … (본인 덱만, 한 트랜잭션)
create or replace function public.reorder_decks(p_deck_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if p_deck_ids is null or cardinality(p_deck_ids) = 0 then
    return;
  end if;
  if cardinality(p_deck_ids) <> (select count(distinct t.id) from unnest(p_deck_ids) as t(id)) then
    raise exception 'duplicate deck ids' using errcode = '22023';
  end if;

  update public.decks d
     set position = t.ord::integer
    from unnest(p_deck_ids) with ordinality as t(id, ord)
   where d.id = t.id
     and d.owner_id = v_uid
     and d.position is distinct from t.ord::integer;
end;
$$;
revoke execute on function public.reorder_decks(uuid[]) from public, anon;
grant execute on function public.reorder_decks(uuid[]) to authenticated;

-- 접근 권한 명시(기존과 같음). position은 열 단위 UPDATE를 주지 않아 reorder_decks로만 바꾼다
grant select, insert, delete on table public.decks to anon, authenticated;
