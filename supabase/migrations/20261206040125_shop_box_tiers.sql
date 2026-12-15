-- 상점 개편: 같은 캐릭터 묶음에서 뽑는 3단계 상자(일반 · 고급 · 최고급) + 확정 상자 마일리지
alter table public.boxes
  add column tier text not null default 'basic' check (tier in ('basic', 'plus', 'premium')),
  add column pool_key text references public.boxes (key),
  add column rarity_boost jsonb not null default '{"common": 1, "rare": 1, "legendary": 1}'::jsonb
    check (jsonb_typeof(rarity_boost) = 'object');

update public.boxes set pool_key = key, name = '일반 보물상자' where key = 'character';

insert into public.boxes (key, name, price, sort_order, tier, pool_key, rarity_boost) values
  ('character_plus', '고급 보물상자', 80, 2, 'plus', 'character', '{"common": 1, "rare": 3, "legendary": 4}'),
  ('character_premium', '최고급 보물상자', 200, 3, 'premium', 'character', '{"common": 0, "rare": 1, "legendary": 1}');

alter table public.boxes alter column pool_key set not null;

-- 유료로 뽑을 때마다 1씩 쌓이고 10이면 최고급 상자를 한 번 무료로 연다. open_box만 바꾼다(직접 UPDATE 권한 없음)
alter table public.profiles add column box_mileage integer not null default 0 check (box_mileage >= 0);

grant select on public.boxes to anon, authenticated;
grant select on public.profiles to anon, authenticated;

drop function public.open_box(text);

create function public.open_box(p_box_key text, p_use_mileage boolean default false)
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
  elsif v_box.tier = 'basic' and not exists (select 1 from public.user_items where user_id = v_uid) then
    -- 첫 뽑기는 일반 상자만 무료: 가진 아이템이 하나도 없을 때(user_items는 사용자가 지울 수 없다)
    v_price := 0;
    v_mileage_change := 0;
  else
    v_price := v_box.price;
    v_mileage_change := 1;
  end if;

  -- 같은 묶음(pool_key)의 아직 없는 캐릭터를 weight × 등급 배수 비율로 뽑는다(배수 0이면 안 나옴).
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
    'mileage', v_mileage + v_mileage_change,
    'equipped', v_equip
  );
end;
$$;

revoke all on function public.open_box(text, boolean) from public, anon;
grant execute on function public.open_box(text, boolean) to authenticated;
