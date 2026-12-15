-- 구글로 로그인한 사용자를 public.users에 자동으로 저장한다.
-- 게스트(익명) 계정은 저장하지 않고, 게스트 계정에 구글을 연결해 is_anonymous가 false가 되면 그때 저장한다.
create table public.users (
  id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  email text,
  name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.users enable row level security;
create policy "users: 본인 조회" on public.users for select to authenticated using (auth.uid() = id);

-- 쓰기는 아래 트리거만
revoke all on table public.users from anon, authenticated;
grant select on table public.users to anon, authenticated;

create or replace function public.sync_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_identity jsonb;
begin
  if new.is_anonymous then
    return new;
  end if;

  -- 게스트 계정에 구글을 연결하면 user_metadata가 비어 있을 수 있어 연결된 identity 정보로 채운다
  select i.identity_data into v_identity
  from auth.identities i
  where i.user_id = new.id
  order by i.created_at desc
  limit 1;

  insert into public.users (id, email, name, avatar_url)
  values (
    new.id,
    coalesce(new.email, v_identity ->> 'email'),
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      nullif(v_identity ->> 'full_name', ''),
      nullif(v_identity ->> 'name', '')
    ),
    coalesce(
      nullif(new.raw_user_meta_data ->> 'avatar_url', ''),
      nullif(new.raw_user_meta_data ->> 'picture', ''),
      nullif(v_identity ->> 'avatar_url', ''),
      nullif(v_identity ->> 'picture', '')
    )
  )
  on conflict (id) do update set
    email = excluded.email,
    name = excluded.name,
    avatar_url = excluded.avatar_url,
    updated_at = now();
  return new;
end;
$$;

revoke execute on function public.sync_user() from public, anon, authenticated;

create trigger on_auth_user_synced
  after insert or update of email, raw_user_meta_data, is_anonymous on auth.users
  for each row execute function public.sync_user();
