-- 프로필: auth.users와 1:1. 재화(xp·coins)와 스트릭은 DB 함수로만 바뀐다.
create table public.profiles (
  id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  nickname text not null default '' check (char_length(nickname) <= 30),
  avatar_config jsonb not null default '{}'::jsonb,
  xp integer not null default 0 check (xp >= 0),
  coins integer not null default 0 check (coins >= 0),
  streak integer not null default 0 check (streak >= 0),
  last_study_date date,
  desired_retention numeric(3, 2) not null default 0.90 check (desired_retention between 0.70 and 0.99),
  daily_new_limit integer not null default 20 check (daily_new_limit between 0 and 9999),
  daily_review_limit integer not null default 200 check (daily_review_limit between 0 and 9999),
  learning_steps text[] not null default array['1m', '10m'],
  tts_voice text,
  age_confirmed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles: 본인 조회" on public.profiles
  for select to authenticated using (auth.uid() = id);
create policy "profiles: 본인 수정" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- 기본 권한을 모두 회수한 뒤 필요한 것만 다시 준다. anon은 정책이 없어 행을 볼 수 없다.
revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to anon, authenticated;
grant update (
  nickname, avatar_config, desired_retention, daily_new_limit, daily_review_limit,
  learning_steps, tts_voice, age_confirmed_at
) on table public.profiles to authenticated;

-- 가입 시 프로필 자동 생성. 이메일 가입은 가입 폼의 만 14세 확인을 메타데이터로 받는다.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, nickname, age_confirmed_at)
  values (
    new.id,
    left(coalesce(
      nullif(new.raw_user_meta_data ->> 'nickname', ''),
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      split_part(coalesce(new.email, ''), '@', 1)
    ), 30),
    case when (new.raw_user_meta_data ->> 'age_confirmed') = 'true' then now() end
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
