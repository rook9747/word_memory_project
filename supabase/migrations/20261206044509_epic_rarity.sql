-- 캐릭터 등급 4단계: 일반 · 희귀 · 에픽 · 전설 (뽑힐 비중 10 · 4 · 2 · 1)
alter table public.items drop constraint items_rarity_check;
alter table public.items add constraint items_rarity_check
  check (rarity in ('common', 'rare', 'epic', 'legendary'));

-- 에픽: 전설에서 기사 · 북극곰, 희귀에서 해적 · 좀비 · 호랑이 · 코끼리
update public.items set rarity = 'epic', weight = 2
where slot = 'character'
  and asset_key in ('character-knight', 'animal-polar', 'character-male-g', 'character-zombie', 'animal-tiger', 'animal-elephant');

-- 희귀: 일반에서 모험가 · 여우
update public.items set rarity = 'rare', weight = 4
where slot = 'character' and asset_key in ('character-raider', 'animal-fox');

-- 상자 등급 배수에 에픽 칸: 일반 상자 1 · 고급 4 · 최고급 1 (open_box는 없는 칸을 1로 읽는다)
update public.boxes set rarity_boost = rarity_boost || '{"epic": 1}'::jsonb where key = 'character';
update public.boxes set rarity_boost = rarity_boost || '{"epic": 4}'::jsonb where key = 'character_plus';
update public.boxes set rarity_boost = rarity_boost || '{"epic": 1}'::jsonb where key = 'character_premium';
alter table public.boxes alter column rarity_boost
  set default '{"common": 1, "rare": 1, "epic": 1, "legendary": 1}'::jsonb;

grant select on public.items, public.boxes to anon, authenticated;
