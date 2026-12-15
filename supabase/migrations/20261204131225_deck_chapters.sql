-- 챕터: 덱의 카드를 N개씩 묶어 보기. decks.chapter_size(묶음 크기, null = 묶지 않음), cards.chapter(챕터 번호)
-- 묶음 크기 범위(5~500)는 lib/constants.ts의 CHAPTER_SIZE_MIN/MAX와 같다
alter table public.decks
  add column chapter_size integer check (chapter_size between 5 and 500);
alter table public.cards
  add column chapter integer check (chapter >= 1);
create index cards_deck_chapter_idx on public.cards (deck_id, chapter);

-- 새 카드: 덱이 챕터로 묶여 있으면 마지막 챕터를 채우고, 다 찼으면 다음 챕터로 (기존 카드는 그대로)
create or replace function public.cards_assign_chapter()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_size integer;
  v_last integer;
  v_count integer;
begin
  if new.chapter is not null then
    return new;
  end if;
  select d.chapter_size into v_size from public.decks d where d.id = new.deck_id;
  if v_size is null then
    return new;
  end if;
  select max(c.chapter) into v_last from public.cards c where c.deck_id = new.deck_id;
  if v_last is null then
    new.chapter := 1;
  else
    select count(*) into v_count from public.cards c where c.deck_id = new.deck_id and c.chapter = v_last;
    new.chapter := case when v_count < v_size then v_last else v_last + 1 end;
  end if;
  return new;
end;
$$;
revoke execute on function public.cards_assign_chapter() from public, anon, authenticated;

create trigger cards_assign_chapter
  before insert on public.cards
  for each row execute function public.cards_assign_chapter();

-- 덱 전체를 카드 순서대로 p_size개씩 다시 묶는다(null이면 챕터 해제). 챕터 수를 돌려준다
create or replace function public.set_deck_chapters(p_deck_id uuid, p_size integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_chapters integer;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if p_size is not null and (p_size < 5 or p_size > 500) then
    raise exception 'invalid chapter size' using errcode = '22023';
  end if;
  perform 1 from public.decks where id = p_deck_id and owner_id = v_uid for update;
  if not found then
    raise exception 'deck not found' using errcode = 'P0002';
  end if;

  update public.decks set chapter_size = p_size where id = p_deck_id;

  if p_size is null then
    update public.cards set chapter = null where deck_id = p_deck_id and chapter is not null;
    return 0;
  end if;

  update public.cards c
     set chapter = s.chapter
    from (
      select id, ((row_number() over (order by position, id) - 1) / p_size + 1)::integer as chapter
        from public.cards
       where deck_id = p_deck_id
    ) s
   where c.id = s.id
     and c.chapter is distinct from s.chapter;

  select coalesce(max(chapter), 0) into v_chapters from public.cards where deck_id = p_deck_id;
  return v_chapters;
end;
$$;
revoke execute on function public.set_deck_chapters(uuid, integer) from public, anon;
grant execute on function public.set_deck_chapters(uuid, integer) to authenticated;

-- 접근 권한 명시(기존과 같음). chapter_size는 열 단위 UPDATE를 주지 않아 set_deck_chapters로만 바꾼다
grant select, insert, delete on table public.decks to anon, authenticated;
grant select, insert, update, delete on table public.cards to anon, authenticated;
