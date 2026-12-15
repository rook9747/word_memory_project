-- 새 계정은 닉네임 없이 시작한다(구글 이름 · 이메일 앞부분을 넣지 않음). 구글 계정은 처음 접속할 때 '닉네임 정하기' 창에서 정한다
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  insert into public.profiles (id, age_confirmed_at)
  values (
    new.id,
    case when (new.raw_user_meta_data ->> 'age_confirmed') = 'true' then now() end
  );
  return new;
end;
$$;

-- 닉네임은 겹치지 않게(대소문자 · 앞뒤 공백 무시). 빈 값(아직 안 정함)은 여럿이어도 된다
create unique index profiles_nickname_unique
  on public.profiles (lower(btrim(nickname)))
  where btrim(nickname) <> '';
