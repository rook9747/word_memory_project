-- 3D 캐릭터 뽑기: 블록 부위 · 펫 · 배경 아이템을 캐릭터 44명(미니 캐릭터 20 + 동물 24)으로 바꾸고, 첫 뽑기는 무료로
do $$
begin
  -- 누가 가진 아이템이 있으면 지우지 않고 멈춘다
  if exists (select 1 from public.user_items) then
    raise exception 'user_items is not empty';
  end if;
end $$;

delete from public.items;
delete from public.boxes;

alter table public.items drop constraint items_starter_not_in_box;
alter table public.items drop column is_starter;
alter table public.items drop constraint items_slot_check;
alter table public.items add constraint items_slot_check check (slot in ('character'));

grant select on table public.items, public.boxes, public.user_items to anon, authenticated;

insert into public.boxes (key, name, price, sort_order) values ('character', '캐릭터 뽑기', 150, 1);

insert into public.items (slot, name, asset_key, rarity, weight, box_key) values
  -- kenney_mini-characters 20명
  ('character', '로봇', 'character-robot', 'legendary', 1, 'character'),
  ('character', '외계인', 'character-alien', 'legendary', 1, 'character'),
  ('character', '기사', 'character-knight', 'legendary', 1, 'character'),
  ('character', '좀비', 'character-zombie', 'rare', 4, 'character'),
  ('character', '군인', 'character-soldier', 'rare', 4, 'character'),
  ('character', '건설 일꾼', 'character-worker', 'rare', 4, 'character'),
  ('character', '해적', 'character-male-g', 'rare', 4, 'character'),
  ('character', '모험가', 'character-raider', 'common', 10, 'character'),
  ('character', '올림머리 소녀', 'character-female-a', 'common', 10, 'character'),
  ('character', '양갈래 소녀', 'character-female-b', 'common', 10, 'character'),
  ('character', '비니 소녀', 'character-female-c', 'common', 10, 'character'),
  ('character', '정장 소녀', 'character-female-d', 'common', 10, 'character'),
  ('character', '연구원', 'character-female-e', 'common', 10, 'character'),
  ('character', '긴 머리 소녀', 'character-female-f', 'common', 10, 'character'),
  ('character', '초록 티 소년', 'character-male-a', 'common', 10, 'character'),
  ('character', '턱수염 아저씨', 'character-male-b', 'common', 10, 'character'),
  ('character', '경찰관', 'character-male-c', 'common', 10, 'character'),
  ('character', '회사원', 'character-male-d', 'common', 10, 'character'),
  ('character', '박사님', 'character-male-e', 'common', 10, 'character'),
  ('character', '민소매 소년', 'character-male-f', 'common', 10, 'character'),
  -- kenney_cube-pets 동물 24마리
  ('character', '사자', 'animal-lion', 'legendary', 1, 'character'),
  ('character', '판다', 'animal-panda', 'legendary', 1, 'character'),
  ('character', '북극곰', 'animal-polar', 'legendary', 1, 'character'),
  ('character', '코끼리', 'animal-elephant', 'rare', 4, 'character'),
  ('character', '기린', 'animal-giraffe', 'rare', 4, 'character'),
  ('character', '코알라', 'animal-koala', 'rare', 4, 'character'),
  ('character', '앵무새', 'animal-parrot', 'rare', 4, 'character'),
  ('character', '펭귄', 'animal-penguin', 'rare', 4, 'character'),
  ('character', '호랑이', 'animal-tiger', 'rare', 4, 'character'),
  ('character', '비버', 'animal-beaver', 'common', 10, 'character'),
  ('character', '꿀벌', 'animal-bee', 'common', 10, 'character'),
  ('character', '토끼', 'animal-bunny', 'common', 10, 'character'),
  ('character', '고양이', 'animal-cat', 'common', 10, 'character'),
  ('character', '애벌레', 'animal-caterpillar', 'common', 10, 'character'),
  ('character', '병아리', 'animal-chick', 'common', 10, 'character'),
  ('character', '젖소', 'animal-cow', 'common', 10, 'character'),
  ('character', '게', 'animal-crab', 'common', 10, 'character'),
  ('character', '사슴', 'animal-deer', 'common', 10, 'character'),
  ('character', '강아지', 'animal-dog', 'common', 10, 'character'),
  ('character', '물고기', 'animal-fish', 'common', 10, 'character'),
  ('character', '여우', 'animal-fox', 'common', 10, 'character'),
  ('character', '멧돼지', 'animal-hog', 'common', 10, 'character'),
  ('character', '원숭이', 'animal-monkey', 'common', 10, 'character'),
  ('character', '돼지', 'animal-pig', 'common', 10, 'character');

-- 착용은 대표 캐릭터 하나({"character": asset_key})만 둔다. 예전 형식(머리 · 상의 · 하의 · 배경)은 비운다
update public.profiles set avatar_config = '{}'::jsonb where avatar_config <> '{}'::jsonb;

create or replace function public.open_box(p_box_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_box public.boxes%rowtype;
  v_coins integer;
  v_config jsonb;
  v_price integer;
  v_item public.items%rowtype;
  v_equip boolean;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select * into v_box from public.boxes
  where key = p_box_key
    and (available_from is null or available_from <= now())
    and (available_until is null or now() < available_until);
  if not found then
    raise exception 'box unavailable' using errcode = 'P0002';
  end if;

  -- 여러 번 빠르게 눌러도 잔액 · 보유를 한 번씩 차례로 확인하도록 프로필 행을 잠근다
  select coins, avatar_config into v_coins, v_config from public.profiles where id = v_uid for update;
  if not found then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;

  -- 첫 뽑기는 무료: 가진 아이템이 하나도 없을 때만(user_items는 사용자가 지울 수 없다)
  v_price := case when exists (select 1 from public.user_items where user_id = v_uid) then v_box.price else 0 end;

  -- 지수분포 키(-ln(u)/weight)가 가장 작은 것을 고르면 weight 비율로 뽑힌다
  select i.* into v_item
  from public.items i
  where i.box_key = v_box.key
    and (i.available_from is null or i.available_from <= now())
    and (i.available_until is null or now() < i.available_until)
    and not exists (select 1 from public.user_items u where u.user_id = v_uid and u.item_id = i.id)
  order by -ln(1 - random()) / i.weight
  limit 1;
  if not found then
    raise exception 'box empty';
  end if;

  if v_coins < v_price then
    raise exception 'not enough coins';
  end if;

  if v_price > 0 then
    update public.profiles set coins = coins - v_price where id = v_uid;
    insert into public.wallet_transactions (user_id, amount, currency, reason, ref_id)
    values (v_uid, -v_price, 'coin', 'purchase', v_item.id);
  end if;
  insert into public.user_items (user_id, item_id) values (v_uid, v_item.id);

  -- 대표 캐릭터가 없으면(첫 뽑기) 뽑은 캐릭터를 바로 대표로 정한다
  v_equip := (v_config ->> 'character') is null;
  if v_equip then
    update public.profiles set avatar_config = jsonb_build_object('character', v_item.asset_key) where id = v_uid;
  end if;

  return jsonb_build_object(
    'item_id', v_item.id,
    'slot', v_item.slot,
    'name', v_item.name,
    'asset_key', v_item.asset_key,
    'rarity', v_item.rarity,
    'price', v_price,
    'coins', v_coins - v_price,
    'equipped', v_equip
  );
end;
$$;

create or replace function public.save_avatar(p_config jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_key text;
  v_config jsonb;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  v_key := case when jsonb_typeof(p_config) = 'object' then p_config ->> 'character' end;
  if v_key is null then
    raise exception 'invalid avatar' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.user_items u
    join public.items i on i.id = u.item_id
    where u.user_id = v_uid and i.slot = 'character' and i.asset_key = v_key
  ) then
    raise exception 'item not owned' using errcode = '42501';
  end if;

  v_config := jsonb_build_object('character', v_key);
  update public.profiles set avatar_config = v_config where id = v_uid;
  return v_config;
end;
$$;

revoke execute on function public.open_box(text), public.save_avatar(jsonb) from public, anon;
grant execute on function public.open_box(text), public.save_avatar(jsonb) to authenticated;
