-- 학습 상태 · 복습 기록 · 학습 세션
-- card_states 컬럼은 ts-fsrs 6.0.1 Card 타입과 1:1 (v6에는 elapsed_days가 없다) + 사용자별 별표
create table public.card_states (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  card_id uuid not null references public.cards (id) on delete cascade,
  due timestamptz not null,
  stability double precision not null default 0,
  difficulty double precision not null default 0,
  scheduled_days integer not null default 0,
  learning_steps integer not null default 0,
  reps integer not null default 0,
  lapses integer not null default 0,
  -- ts-fsrs State: 0 New, 1 Learning, 2 Review, 3 Relearning
  state smallint not null default 0 check (state between 0 and 3),
  last_review timestamptz,
  starred boolean not null default false,
  primary key (user_id, card_id)
);
create index card_states_user_due_idx on public.card_states (user_id, due);
create index card_states_card_idx on public.card_states (card_id);

-- 카드를 지워도 기록은 남긴다(card_id·deck_id만 비움): 히트맵·스트릭·일일 목표 수치가 줄지 않게.
create table public.review_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  card_id uuid references public.cards (id) on delete set null,
  deck_id uuid references public.decks (id) on delete set null,
  rating smallint not null check (rating between 1 and 4),
  -- lib/constants.ts STUDY_MODES와 같은 값
  mode text not null check (mode in ('flashcards', 'review', 'write', 'spell', 'test', 'match')),
  response_ms integer not null check (response_ms >= 0),
  -- 평가 직전 상태(신규·복습 일일 한도 계산용)
  state smallint not null check (state between 0 and 3),
  reviewed_at timestamptz not null default now(),
  review_date date not null default ((now() at time zone 'Asia/Seoul')::date)
);
create index review_logs_user_date_idx on public.review_logs (user_id, review_date);
create index review_logs_user_card_idx on public.review_logs (user_id, card_id);

create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  deck_id uuid references public.decks (id) on delete set null,
  mode text not null check (mode in ('flashcards', 'review', 'write', 'spell', 'test', 'match')),
  correct integer not null default 0 check (correct >= 0),
  total integer not null default 0 check (total >= 0),
  duration_s integer not null default 0 check (duration_s >= 0),
  started_at timestamptz not null default now()
);
create index study_sessions_user_idx on public.study_sessions (user_id, started_at);

alter table public.card_states enable row level security;
alter table public.review_logs enable row level security;
alter table public.study_sessions enable row level security;

create policy "card_states: 본인 조회" on public.card_states for select to authenticated using (auth.uid() = user_id);
create policy "review_logs: 본인 조회" on public.review_logs for select to authenticated using (auth.uid() = user_id);
create policy "study_sessions: 본인 조회" on public.study_sessions for select to authenticated using (auth.uid() = user_id);

-- 쓰기는 모두 DB 함수(submit_review, toggle_star, 2단계 세션 저장 함수)로만 한다.
revoke all on table public.card_states, public.review_logs, public.study_sessions from anon, authenticated;
grant select on table public.card_states, public.review_logs, public.study_sessions to anon, authenticated;

-- 별표 토글: 아직 학습 기록이 없는 카드면 ts-fsrs createEmptyCard와 같은 신규 상태로 만든다.
create or replace function public.toggle_star(p_card_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_starred boolean;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if not exists (
    select 1 from public.cards c join public.decks d on d.id = c.deck_id
    where c.id = p_card_id and d.owner_id = v_uid
  ) then
    raise exception 'card not found' using errcode = 'P0002';
  end if;

  insert into public.card_states as cs (user_id, card_id, due, starred)
  values (v_uid, p_card_id, now(), true)
  on conflict (user_id, card_id) do update set starred = not cs.starred
  returning cs.starred into v_starred;

  return v_starred;
end;
$$;

revoke execute on function public.toggle_star(uuid) from public, anon;
grant execute on function public.toggle_star(uuid) to authenticated;
