-- 2D 프로필 아이콘. 키 목록은 lib/constants.ts PROFILE_ICONS와 같다. 기본은 파랑 로봇
alter table public.profiles
  add column icon text not null default 'robot-blue'
  constraint profiles_icon_check check (icon in (
    'robot-blue', 'robot-mint', 'robot-yellow', 'robot-purple',
    'cat', 'penguin', 'bear', 'bunny', 'puppy', 'fox', 'panda', 'frog'
  ));

-- 읽기는 표 단위 권한 그대로. 바꾸기는 이 칸만 열고, 행은 정책 '본인 수정'이 본인 것만 허락한다
grant select on public.profiles to anon, authenticated;
grant update (icon) on public.profiles to authenticated;
