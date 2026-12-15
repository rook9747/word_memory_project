-- 덱 상점 2단계 (docs/deck-shop.md): 상점 목록 · 미리 보기 · 사기
-- 다른 사람의 덱 · 카드 · 프로필은 RLS로 막혀 있어, 판매 중인 덱에 필요한 칸만 아래 함수로 꺼낸다
-- 판매자 몫 70% · 미리 보기 10장 · 카드 20~2,000장은 lib/constants.ts DECK_SELLER_SHARE_PERCENT · DECK_PREVIEW_CARDS ·
-- DECK_LISTING_MIN/MAX_CARDS와 같은 값

-- 상점 목록(최신순): 판매 덱 정보 · 지금 카드 수 · 판매자 닉네임 · 내 판매인지 · 산 적 있는지 · 내 덱에 있는 복사본
create or replace function public.list_deck_listings()
returns table (
  id uuid,
  deck_id uuid,
  title text,
  lang_front text,
  lang_back text,
  card_count integer,
  seller_name text,
  price integer,
  description text,
  sales_count integer,
  created_at timestamptz,
  mine boolean,
  purchased boolean,
  owned_deck_id uuid
)
language sql
stable
security definer
set search_path = public
as $$
  select l.id, l.deck_id, d.title, d.lang_front, d.lang_back,
         (select count(*)::integer from public.cards c where c.deck_id = l.deck_id),
         coalesce(btrim(p.nickname), ''),
         l.price, l.description, l.sales_count, l.created_at,
         l.user_id = auth.uid(),
         dp.id is not null,
         dp.deck_id
  from public.deck_listings l
  join public.decks d on d.id = l.deck_id
  left join public.profiles p on p.id = l.user_id
  left join public.deck_purchases dp on dp.source_deck_id = l.deck_id and dp.user_id = auth.uid()
  order by l.created_at desc;
$$;

-- 미리 보기: 판매 중인 덱의 앞 10장(덱 화면과 같은 순서)
create or replace function public.get_deck_preview(p_listing_id uuid)
returns table (front text, back text)
language sql
stable
security definer
set search_path = public
as $$
  select c.front, c.back
  from public.deck_listings l
  join public.cards c on c.deck_id = l.deck_id
  where l.id = p_listing_id
  order by c.position, c.id
  limit 10;
$$;

-- 사기: 코인 차감 · 판매자 지급(70%) · 덱 복사 · 구매 기록을 한 트랜잭션으로.
-- 산 적이 있는데 복사본을 지웠으면 다시 무료로 받는다(판매 수는 그대로)
create or replace function public.buy_deck(p_listing_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_listing public.deck_listings%rowtype;
  v_deck public.decks%rowtype;
  v_purchase public.deck_purchases%rowtype;
  v_has_purchase boolean;
  v_cards integer;
  v_coins integer;
  v_price integer;
  v_share integer;
  v_new_deck uuid;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  -- 같은 덱을 여러 사람이 동시에 사도 판매 수를 차례로 올리도록 판매 행을 잠근다
  select * into v_listing from public.deck_listings where id = p_listing_id for update;
  if not found then
    raise exception 'listing not found' using errcode = 'P0002';
  end if;
  if v_listing.user_id = v_uid then
    raise exception 'own deck';
  end if;

  -- 구매자 · 판매자 프로필을 id 순서로 잠근다: 같은 사람이 두 번 눌러도 차례로, 서로의 덱을 동시에 사도 교착 없이
  perform 1 from public.profiles where id in (v_uid, v_listing.user_id) order by id for update;
  select coins into v_coins from public.profiles where id = v_uid;
  if not found then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;

  select * into v_purchase from public.deck_purchases
  where source_deck_id = v_listing.deck_id and user_id = v_uid;
  v_has_purchase := found;
  if v_has_purchase and v_purchase.deck_id is not null then
    raise exception 'already owned';
  end if;

  -- 올린 뒤 덱이 바뀌었을 수 있어 살 때 장수를 다시 확인한다 (publish_deck과 같은 20~2,000장)
  select * into v_deck from public.decks where id = v_listing.deck_id;
  select count(*) into v_cards from public.cards where deck_id = v_listing.deck_id;
  if v_cards < 20 or v_cards > 2000 then
    raise exception 'deck unavailable';
  end if;

  v_price := case when v_has_purchase then 0 else v_listing.price end;
  if v_coins < v_price then
    raise exception 'not enough coins';
  end if;

  -- 복사: 덱(제목 · 언어 · 챕터 크기)과 카드(챕터 번호 그대로라 챕터 트리거는 건너뛴다). 폴더 · 책갈피는 비운다
  insert into public.decks (owner_id, title, lang_front, lang_back, source, chapter_size)
  values (v_uid, v_deck.title, v_deck.lang_front, v_deck.lang_back, 'clone', v_deck.chapter_size)
  returning id into v_new_deck;
  insert into public.cards (deck_id, front, back, example, note, position, chapter)
  select v_new_deck, c.front, c.back, c.example, c.note, c.position, c.chapter
  from public.cards c
  where c.deck_id = v_listing.deck_id;

  if v_price > 0 then
    update public.profiles set coins = coins - v_price where id = v_uid;
    insert into public.wallet_transactions (user_id, amount, currency, reason, ref_id)
    values (v_uid, -v_price, 'coin', 'deck_buy', v_listing.deck_id);
    -- 판매자는 70%만 받고 나머지는 사라진다 (코인이 계속 불어나지 않게)
    v_share := v_price * 70 / 100;
    if v_share > 0 then
      update public.profiles set coins = coins + v_share where id = v_listing.user_id;
      insert into public.wallet_transactions (user_id, amount, currency, reason, ref_id)
      values (v_listing.user_id, v_share, 'coin', 'deck_sale', v_listing.deck_id);
    end if;
  end if;

  if v_has_purchase then
    update public.deck_purchases set deck_id = v_new_deck where id = v_purchase.id;
  else
    insert into public.deck_purchases (source_deck_id, user_id, deck_id, price)
    values (v_listing.deck_id, v_uid, v_new_deck, v_price);
    update public.deck_listings set sales_count = sales_count + 1 where id = p_listing_id;
  end if;

  return jsonb_build_object(
    'deck_id', v_new_deck,
    'price', v_price,
    'coins', v_coins - v_price,
    'redownload', v_has_purchase
  );
end;
$$;

revoke execute on function public.list_deck_listings(), public.get_deck_preview(uuid), public.buy_deck(uuid) from public, anon;
grant execute on function public.list_deck_listings(), public.get_deck_preview(uuid), public.buy_deck(uuid) to authenticated;
