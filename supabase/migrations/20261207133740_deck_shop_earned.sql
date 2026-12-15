-- 덱 상점 3단계 (docs/deck-shop.md): 상점 목록에 '번 코인'(내가 올린 덱만, 판매 기록 deck_sale 합) 추가
-- 돌려주는 칸이 바뀌어 지우고 다시 만든다(권한도 다시)
drop function if exists public.list_deck_listings();

create function public.list_deck_listings()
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
  owned_deck_id uuid,
  earned integer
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
         dp.deck_id,
         -- 가격을 바꿔도 실제로 받은 코인이 맞게 판매 기록에서 더한다 (다른 사람 판매는 0)
         case when l.user_id = auth.uid() then
           (select coalesce(sum(w.amount), 0)::integer from public.wallet_transactions w
            where w.user_id = auth.uid() and w.reason = 'deck_sale' and w.ref_id = l.deck_id)
         else 0 end
  from public.deck_listings l
  join public.decks d on d.id = l.deck_id
  left join public.profiles p on p.id = l.user_id
  left join public.deck_purchases dp on dp.source_deck_id = l.deck_id and dp.user_id = auth.uid()
  order by l.created_at desc;
$$;

revoke execute on function public.list_deck_listings() from public, anon;
grant execute on function public.list_deck_listings() to authenticated;
