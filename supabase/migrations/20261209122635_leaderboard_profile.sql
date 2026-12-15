-- 순위표 줄마다 프로필 창 · 시상대에 쓸 2D 아이콘 · 배경 · 춤 키도 준다(줄을 누르면 추가 조회 없이 프로필 창).
-- 돌려주는 칸이 바뀌어 지우고 다시 만든다. 사용자 id는 여전히 내보내지 않는다
drop function if exists public.get_xp_leaderboard();

create function public.get_xp_leaderboard()
returns table (
  rank integer,
  nickname text,
  xp integer,
  icon text,
  character_key text,
  background_key text,
  dance_key text,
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
           p.icon,
           nullif(p.avatar_config ->> 'character', '') as character_key,
           nullif(p.avatar_config ->> 'background', '') as background_key,
           nullif(p.avatar_config ->> 'dance', '') as dance_key,
           rank() over (order by p.xp desc)::integer as rank,
           row_number() over (order by p.xp desc, p.created_at) as rn,
           count(*) over ()::integer as total
    from public.profiles p
    where p.xp > 0
  )
  select r.rank, r.nickname, r.xp, r.icon, r.character_key, r.background_key, r.dance_key, r.id = auth.uid(), r.total
  from ranked r
  where r.rn <= 50 or r.id = auth.uid()
  order by r.rn;
$$;

revoke execute on function public.get_xp_leaderboard() from public, anon;
grant execute on function public.get_xp_leaderboard() to authenticated;
