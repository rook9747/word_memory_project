-- 꾸미기 칸에 '춤'을 더하고 춤 8개를 넣는다 (춤 상자는 상점 단계에서 만들고 box_key를 그때 잇는다)
alter table public.items drop constraint items_slot_check;
alter table public.items add constraint items_slot_check check (slot in ('character', 'background', 'dance'));

insert into public.items (slot, name, asset_key, rarity, weight, box_key) values
  ('dance', '들썩들썩', 'dance-bounce', 'common', 10, null),
  ('dance', '살랑살랑', 'dance-sway', 'common', 10, null),
  ('dance', '짝짝 박수', 'dance-clap', 'common', 10, null),
  ('dance', '깡충깡충', 'dance-hop', 'common', 10, null),
  ('dance', '로봇 춤', 'dance-robot', 'rare', 4, null),
  ('dance', '만세 웨이브', 'dance-wave', 'rare', 4, null),
  ('dance', '빙글빙글', 'dance-spin', 'epic', 2, null),
  ('dance', '슈퍼스타', 'dance-superstar', 'legendary', 1, null)
on conflict (slot, asset_key) do nothing;

-- 아이템 목록은 읽기만 한다 (쓰기는 마이그레이션 · DB 함수로만)
grant select on public.items to anon, authenticated;
