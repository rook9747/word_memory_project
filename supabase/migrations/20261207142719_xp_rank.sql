-- XP 랭크 1단계: 닉네임 12자 · 순위표 함수
-- 닉네임은 순위표 · 덱 상점 판매자 이름으로 다른 사람에게 보인다. 길이는 lib/constants.ts NICKNAME_MAX와 같은 값

-- 지금 닉네임이 있는 사람이 없어(최대 0자) 줄여도 걸리는 행이 없다
alter table public.profiles drop constraint profiles_nickname_check;
alter table public.profiles add constraint profiles_nickname_check check (char_length(nickname) <= 12);

-- 새 사용자 트리거도 12자에 맞춘다 (구글 이름이 길면 가입이 실패하지 않게)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  insert into public.profiles (id, nickname, age_confirmed_at)
  values (
    new.id,
    left(btrim(coalesce(
      nullif(new.raw_user_meta_data ->> 'nickname', ''),
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      split_part(coalesce(new.email, ''), '@', 1)
    )), 12),
    case when (new.raw_user_meta_data ->> 'age_confirmed') = 'true' then now() end
  );
  return new;
end;
$function$;

-- 순위표: XP 1 이상인 사람만, XP 높은 순(같으면 같은 순위). 위 50명 + 50위 밖이면 나도 한 줄.
-- 다른 사람 프로필은 RLS로 막혀 있어 보여 줄 칸(닉네임 · XP · 대표 캐릭터)만 꺼낸다
create or replace function public.get_xp_leaderboard()
returns table (
  rank integer,
  nickname text,
  xp integer,
  character_key text,
  is_me boolean,
  total integer
)
language sql
stable
security definer
set search_path = public
as $$
  with ranked as (
    select p.id,
           btrim(p.nickname) as nickname,
           p.xp,
           nullif(p.avatar_config ->> 'character', '') as character_key,
           rank() over (order by p.xp desc)::integer as rank,
           row_number() over (order by p.xp desc, p.created_at) as rn,
           count(*) over ()::integer as total
    from public.profiles p
    where p.xp > 0
  )
  select r.rank, r.nickname, r.xp, r.character_key, r.id = auth.uid(), r.total
  from ranked r
  where r.rn <= 50 or r.id = auth.uid()
  order by r.rn;
$$;

revoke execute on function public.get_xp_leaderboard() from public, anon;
grant execute on function public.get_xp_leaderboard() to authenticated;
