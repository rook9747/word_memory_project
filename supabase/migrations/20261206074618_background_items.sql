-- 프로필 꾸미기 2단계: 배경 아이템 8종 · 배경 보물상자(40코인). 기본 배경(연보라)은 아이템이 아니다
alter table public.items drop constraint items_slot_check;
alter table public.items add constraint items_slot_check
  check (slot in ('character', 'background'));

-- 배경 보물상자: 배경 묶음(pool_key)에서만 뽑는다. 등급 배수는 모두 1
insert into public.boxes (key, name, price, sort_order, tier, pool_key, rarity_boost)
values ('background', '배경 보물상자', 40, 10, 'basic', 'background',
        '{"common": 1, "rare": 1, "epic": 1, "legendary": 1}'::jsonb);

-- 그림은 화면 코드에 asset_key별 SVG로 있다. 뽑힐 비중: 일반 10 · 희귀 4 · 에픽 2 · 전설 1
insert into public.items (slot, name, asset_key, rarity, weight, box_key) values
  ('background', '맑은 하늘', 'bg-sky', 'common', 10, 'background'),
  ('background', '노을', 'bg-sunset', 'common', 10, 'background'),
  ('background', '숲', 'bg-forest', 'common', 10, 'background'),
  ('background', '바다', 'bg-ocean', 'common', 10, 'background'),
  ('background', '눈 오는 날', 'bg-snow', 'rare', 4, 'background'),
  ('background', '사탕 나라', 'bg-candy', 'rare', 4, 'background'),
  ('background', '밤하늘', 'bg-night', 'epic', 2, 'background'),
  ('background', '우주', 'bg-space', 'legendary', 1, 'background');

-- 첫 무료 뽑기는 캐릭터 일반 상자에서 가진 캐릭터가 없을 때만, 자동 대표 지정은 캐릭터만(배경 칸은 그대로 둔다)
create or replace function public.open_box(p_box_key text, p_use_mileage boolean default false)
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
  v_mileage integer;
  v_price integer;
  v_mileage_change integer;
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

  -- 여러 번 빠르게 눌러도 잔액 · 마일리지 · 보유를 한 번씩 차례로 확인하도록 프로필 행을 잠근다
  select coins, avatar_config, box_mileage into v_coins, v_config, v_mileage
  from public.profiles where id = v_uid for update;
  if not found then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;

  if p_use_mileage then
    -- 확정 상자: 마일리지 10(lib/constants.ts BOX_MILEAGE_GOAL)으로 최고급 상자를 한 번 무료로
    if v_box.tier <> 'premium' then
      raise exception 'mileage not allowed';
    end if;
    if v_mileage < 10 then
      raise exception 'not enough mileage';
    end if;
    v_price := 0;
    v_mileage_change := -10;
  elsif v_box.tier = 'basic' and v_box.pool_key = 'character' and not exists (
    select 1 from public.user_items u
    join public.items i on i.id = u.item_id
    where u.user_id = v_uid and i.slot = 'character'
  ) then
    -- 첫 뽑기는 일반 캐릭터 상자만 무료: 가진 캐릭터가 하나도 없을 때(user_items는 사용자가 지울 수 없다)
    v_price := 0;
    v_mileage_change := 0;
  else
    v_price := v_box.price;
    v_mileage_change := 1;
  end if;

  -- 같은 묶음(pool_key)의 아직 없는 아이템을 weight × 등급 배수 비율로 뽑는다(배수 0이면 안 나옴).
  -- 지수분포 키(-ln(u)/가중치)가 가장 작은 것을 고르면 가중치 비율로 뽑힌다
  select i.* into v_item
  from public.items i
  where i.box_key = v_box.pool_key
    and (i.available_from is null or i.available_from <= now())
    and (i.available_until is null or now() < i.available_until)
    and i.weight * coalesce((v_box.rarity_boost ->> i.rarity)::numeric, 1) > 0
    and not exists (select 1 from public.user_items u where u.user_id = v_uid and u.item_id = i.id)
  order by -ln(1 - random()) / (i.weight * coalesce((v_box.rarity_boost ->> i.rarity)::numeric, 1))
  limit 1;
  if not found then
    raise exception 'box empty';
  end if;

  if v_coins < v_price then
    raise exception 'not enough coins';
  end if;

  update public.profiles
  set coins = coins - v_price, box_mileage = box_mileage + v_mileage_change
  where id = v_uid;
  if v_price > 0 then
    insert into public.wallet_transactions (user_id, amount, currency, reason, ref_id)
    values (v_uid, -v_price, 'coin', 'purchase', v_item.id);
  end if;
  insert into public.user_items (user_id, item_id) values (v_uid, v_item.id);

  -- 대표 캐릭터가 없으면(첫 캐릭터) 뽑은 캐릭터를 바로 대표로 정한다. 배경 칸은 그대로 둔다
  v_equip := v_item.slot = 'character' and (v_config ->> 'character') is null;
  if v_equip then
    update public.profiles
    set avatar_config = (case when jsonb_typeof(v_config) = 'object' then v_config else '{}'::jsonb end)
                        || jsonb_build_object('character', v_item.asset_key)
    where id = v_uid;
  end if;

  return jsonb_build_object(
    'item_id', v_item.id,
    'slot', v_item.slot,
    'name', v_item.name,
    'asset_key', v_item.asset_key,
    'rarity', v_item.rarity,
    'price', v_price,
    'coins', v_coins - v_price,
    'mileage', v_mileage + v_mileage_change,
    'equipped', v_equip
  );
end;
$$;

-- 꾸미기 저장: 보낸 칸만 바꾼다. 배경은 null이면 기본 배경으로(칸 삭제), 캐릭터는 비울 수 없다
create or replace function public.save_avatar(p_config jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_config jsonb;
  v_slot text;
  v_key text;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if jsonb_typeof(p_config) is distinct from 'object' or not (p_config ?| array['character', 'background']) then
    raise exception 'invalid avatar' using errcode = '22023';
  end if;

  select avatar_config into v_config from public.profiles where id = v_uid for update;
  if not found then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;
  v_config := case when jsonb_typeof(v_config) = 'object' then v_config else '{}'::jsonb end;

  foreach v_slot in array array['character', 'background'] loop
    continue when not (p_config ? v_slot);
    if v_slot = 'background' and jsonb_typeof(p_config -> v_slot) = 'null' then
      v_config := v_config - v_slot;
      continue;
    end if;
    if jsonb_typeof(p_config -> v_slot) is distinct from 'string' then
      raise exception 'invalid avatar' using errcode = '22023';
    end if;
    v_key := p_config ->> v_slot;
    if not exists (
      select 1 from public.user_items u
      join public.items i on i.id = u.item_id
      where u.user_id = v_uid and i.slot = v_slot and i.asset_key = v_key
    ) then
      raise exception 'item not owned' using errcode = '42501';
    end if;
    v_config := v_config || jsonb_build_object(v_slot, v_key);
  end loop;

  update public.profiles set avatar_config = v_config where id = v_uid;
  return v_config;
end;
$$;

revoke all on function public.open_box(text, boolean) from public, anon;
grant execute on function public.open_box(text, boolean) to authenticated;
revoke all on function public.save_avatar(jsonb) from public, anon;
grant execute on function public.save_avatar(jsonb) to authenticated;
grant select on public.items, public.boxes to anon, authenticated;
