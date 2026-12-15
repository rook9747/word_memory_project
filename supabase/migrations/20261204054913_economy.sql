-- 재화 · 상점 테이블(1단계에서는 구조만 만든다)

-- 보상 수치·상한을 모으는 단일 행 설정 테이블. DB 함수만 이 값을 쓰고 화면은 읽기만 한다.
create table public.reward_config (
  id boolean primary key default true check (id),
  review_coin integer not null default 1,
  review_xp integer not null default 2,
  review_card_daily_cap integer not null default 1,   -- 같은 카드 하루 보상 횟수
  review_daily_cap integer not null default 500,      -- 복습 보상 하루 전체 횟수
  min_response_ms integer not null default 800,       -- 이보다 빠른 응답은 미지급
  daily_goal_cards integer not null default 50,
  daily_goal_coin integer not null default 20,
  daily_goal_xp integer not null default 30,
  streak7_coin integer not null default 50,
  test_coin integer not null default 10,
  test_xp integer not null default 20,
  test_min_accuracy numeric(3, 2) not null default 0.90,
  test_daily_cap integer not null default 3,
  match_coin integer not null default 5,
  match_xp integer not null default 10,
  match_daily_cap integer not null default 3
);
insert into public.reward_config (id) values (true);

-- lib/constants.ts CURRENCIES · WALLET_REASONS와 같은 값
create table public.wallet_transactions (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  amount integer not null,
  currency text not null check (currency in ('coin', 'xp')),
  reason text not null check (reason in ('review', 'daily_goal', 'streak_7', 'test', 'match', 'purchase')),
  ref_id uuid,
  created_at timestamptz not null default now(),
  tx_date date not null default ((now() at time zone 'Asia/Seoul')::date)
);
create index wallet_tx_user_reason_date_idx on public.wallet_transactions (user_id, reason, tx_date);

-- lib/constants.ts AVATAR_SLOTS와 같은 값
create table public.items (
  id uuid primary key default gen_random_uuid(),
  slot text not null check (slot in ('body', 'hair', 'outfit', 'hat', 'accessory', 'background', 'pet')),
  name text not null,
  price integer not null check (price >= 0),
  svg_url text not null,
  available_from timestamptz,
  available_until timestamptz,
  created_at timestamptz not null default now()
);

create table public.user_items (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  equipped boolean not null default false,
  acquired_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

alter table public.reward_config enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.items enable row level security;
alter table public.user_items enable row level security;

create policy "reward_config: 로그인 사용자 조회" on public.reward_config for select to authenticated using (true);
create policy "wallet_transactions: 본인 조회" on public.wallet_transactions for select to authenticated using (auth.uid() = user_id);
create policy "items: 로그인 사용자 조회" on public.items for select to authenticated using (true);
create policy "user_items: 본인 조회" on public.user_items for select to authenticated using (auth.uid() = user_id);

-- 쓰기는 DB 함수만(submit_review, 3단계 buy_item 등)
revoke all on table public.reward_config, public.wallet_transactions, public.items, public.user_items from anon, authenticated;
grant select on table public.reward_config, public.wallet_transactions, public.items, public.user_items to anon, authenticated;
