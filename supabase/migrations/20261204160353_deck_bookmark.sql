-- 덱 책갈피: 여기까지 봤다고 표시한 카드 (같은 덱 카드만, 그 카드를 지우면 비워진다)
alter table public.cards
  add constraint cards_deck_id_id_key unique (deck_id, id);

alter table public.decks
  add column bookmark_card_id uuid;

alter table public.decks
  add constraint decks_bookmark_card_fkey
  foreign key (id, bookmark_card_id) references public.cards (deck_id, id)
  on delete set null (bookmark_card_id);

comment on column public.decks.bookmark_card_id is '책갈피 카드 (null = 없음). 같은 덱의 카드만 가리킨다';

-- 수정은 기존 '본인 수정' RLS 정책을 그대로 따른다
grant update (bookmark_card_id) on public.decks to anon, authenticated;
