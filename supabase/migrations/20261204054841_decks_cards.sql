-- 폴더 · 덱 · 카드. 카드 내용(cards)과 사용자별 학습 상태(card_states)를 분리한다.
create table public.folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 50),
  created_at timestamptz not null default now()
);
create index folders_owner_idx on public.folders (owner_id);

create table public.decks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  folder_id uuid references public.folders (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  lang_front text not null default 'en' check (char_length(lang_front) between 2 and 10),
  lang_back text not null default 'ko' check (char_length(lang_back) between 2 and 10),
  share_code text unique,
  -- lib/constants.ts DECK_SOURCES와 같은 값
  source text not null default 'manual' check (source in ('paste', 'csv', 'xlsx', 'manual', 'clone')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index decks_owner_idx on public.decks (owner_id);
create index decks_folder_idx on public.decks (folder_id);

create table public.cards (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null references public.decks (id) on delete cascade,
  front text not null check (char_length(btrim(front)) between 1 and 500),
  back text not null check (char_length(btrim(back)) between 1 and 2000),
  example text check (char_length(example) <= 2000),
  note text check (char_length(note) <= 2000),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (deck_id, front)
);
create index cards_deck_position_idx on public.cards (deck_id, position);

alter table public.folders enable row level security;
alter table public.decks enable row level security;
alter table public.cards enable row level security;

create policy "folders: 본인 조회" on public.folders for select to authenticated using (auth.uid() = owner_id);
create policy "folders: 본인 추가" on public.folders for insert to authenticated with check (auth.uid() = owner_id);
create policy "folders: 본인 수정" on public.folders for update to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "folders: 본인 삭제" on public.folders for delete to authenticated using (auth.uid() = owner_id);

-- 폴더는 내 폴더만 지정할 수 있다
create policy "decks: 본인 조회" on public.decks for select to authenticated using (auth.uid() = owner_id);
create policy "decks: 본인 추가" on public.decks for insert to authenticated
  with check (auth.uid() = owner_id and (folder_id is null or exists (
    select 1 from public.folders f where f.id = folder_id and f.owner_id = auth.uid())));
create policy "decks: 본인 수정" on public.decks for update to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id and (folder_id is null or exists (
    select 1 from public.folders f where f.id = folder_id and f.owner_id = auth.uid())));
create policy "decks: 본인 삭제" on public.decks for delete to authenticated using (auth.uid() = owner_id);

create policy "cards: 내 덱 카드 조회" on public.cards for select to authenticated
  using (exists (select 1 from public.decks d where d.id = deck_id and d.owner_id = auth.uid()));
create policy "cards: 내 덱에 추가" on public.cards for insert to authenticated
  with check (exists (select 1 from public.decks d where d.id = deck_id and d.owner_id = auth.uid()));
create policy "cards: 내 덱 카드 수정" on public.cards for update to authenticated
  using (exists (select 1 from public.decks d where d.id = deck_id and d.owner_id = auth.uid()))
  with check (exists (select 1 from public.decks d where d.id = deck_id and d.owner_id = auth.uid()));
create policy "cards: 내 덱 카드 삭제" on public.cards for delete to authenticated
  using (exists (select 1 from public.decks d where d.id = deck_id and d.owner_id = auth.uid()));

revoke all on table public.folders, public.decks, public.cards from anon, authenticated;
grant select, insert, update, delete on table public.folders, public.decks, public.cards to anon, authenticated;
-- 공유 코드는 3단계 clone_deck 함수가 다룬다. 사용자가 직접 바꾸지 못하게 컬럼 단위로 제한.
revoke update on table public.decks from anon, authenticated;
grant update (folder_id, title, lang_front, lang_back, source, updated_at) on table public.decks to anon, authenticated;

-- updated_at 자동 갱신
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger decks_touch before update on public.decks
  for each row execute function public.touch_updated_at();
create trigger cards_touch before update on public.cards
  for each row execute function public.touch_updated_at();
