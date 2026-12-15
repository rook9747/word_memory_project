-- 덱 상점 1단계 (docs/deck-shop.md): 판매 목록 · 구매 기록(2단계 buy_deck이 씀) · 올리기/내리기 함수
-- 가격 · 장수 · 설명 길이는 lib/constants.ts DECK_PRICE_MAX · DECK_LISTING_MIN/MAX_CARDS · DECK_DESCRIPTION_MAX와 같은 값

-- 덱 1개당 1줄. user_id = 판매자. 누구나 읽고, 쓰기는 publish_deck · unpublish_deck(· 2단계 buy_deck)으로만
create table public.deck_listings (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null unique references public.decks (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  price integer not null check (price between 0 and 300),
  description text not null default '' check (char_length(description) <= 200),
  sales_count integer not null default 0 check (sales_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index deck_listings_user_idx on public.deck_listings (user_id);

-- 같은 판매 덱은 한 사람이 한 번만 산다. user_id = 구매자, deck_id = 받은 복사본(지우면 비워져 다시 무료로 받는다)
create table public.deck_purchases (
  id uuid primary key default gen_random_uuid(),
  source_deck_id uuid not null references public.decks (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  deck_id uuid references public.decks (id) on delete set null,
  price integer not null check (price >= 0),
  created_at timestamptz not null default now(),
  unique (source_deck_id, user_id)
);
create index deck_purchases_user_idx on public.deck_purchases (user_id);
create index deck_purchases_deck_idx on public.deck_purchases (deck_id);

alter table public.deck_listings enable row level security;
alter table public.deck_purchases enable row level security;
create policy "deck_listings: 로그인 사용자 조회" on public.deck_listings for select to authenticated using (true);
create policy "deck_purchases: 본인 조회" on public.deck_purchases for select to authenticated using (auth.uid() = user_id);
revoke all on table public.deck_listings, public.deck_purchases from anon, authenticated;
grant select on table public.deck_listings, public.deck_purchases to anon, authenticated;

-- lib/constants.ts WALLET_REASONS와 같은 값: 덱 구매(−) · 판매 수익(+)
alter table public.wallet_transactions drop constraint wallet_transactions_reason_check;
alter table public.wallet_transactions add constraint wallet_transactions_reason_check
  check (reason in ('review', 'daily_goal', 'streak_7', 'test', 'match', 'purchase', 'deck_buy', 'deck_sale'));

-- 올리기 · 가격과 설명 고치기: 내 덱 · 복사본 아님 · 카드 20~2,000장 · 가격 0~300 · 설명 200자
create or replace function public.publish_deck(p_deck_id uuid, p_price integer, p_description text)
returns public.deck_listings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_source text;
  v_cards integer;
  v_description text := btrim(coalesce(p_description, ''));
  v_listing public.deck_listings%rowtype;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select source into v_source from public.decks where id = p_deck_id and owner_id = v_uid;
  if not found then
    raise exception 'deck not found' using errcode = 'P0002';
  end if;
  if v_source = 'clone' then
    raise exception 'cloned deck';
  end if;
  if p_price is null or p_price not between 0 and 300 then
    raise exception 'invalid price' using errcode = '22023';
  end if;
  if char_length(v_description) > 200 then
    raise exception 'description too long' using errcode = '22023';
  end if;

  select count(*) into v_cards from public.cards where deck_id = p_deck_id;
  if v_cards < 20 then
    raise exception 'too few cards';
  end if;
  if v_cards > 2000 then
    raise exception 'too many cards';
  end if;

  insert into public.deck_listings (deck_id, user_id, price, description)
  values (p_deck_id, v_uid, p_price, v_description)
  on conflict (deck_id) do update
    set price = excluded.price, description = excluded.description, updated_at = now()
  returning * into v_listing;
  return v_listing;
end;
$$;

-- 내리기: 내가 올린 판매만 지운다 (이미 산 사람의 복사본은 그대로)
create or replace function public.unpublish_deck(p_deck_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  delete from public.deck_listings where deck_id = p_deck_id and user_id = v_uid;
end;
$$;

revoke execute on function public.publish_deck(uuid, integer, text), public.unpublish_deck(uuid) from public, anon;
grant execute on function public.publish_deck(uuid, integer, text), public.unpublish_deck(uuid) to authenticated;
