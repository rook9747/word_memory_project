-- 캐릭터 꾸미기 3단계: 아이템은 코인으로 랜덤 상자를 열어 얻는다(이미 가진 아이템은 다시 나오지 않음).
-- 착용 상태는 profiles.avatar_config 하나로 두고, save_avatar로만 바꾼다.

-- 상자: 가격 · 판매 기간(시즌 상자). open_box가 가격을 이 표에서 읽는다
create table public.boxes (
  key text primary key,
  name text not null,
  price integer not null check (price > 0),
  available_from timestamptz,
  available_until timestamptz,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.boxes enable row level security;
create policy "boxes: 로그인 사용자 조회" on public.boxes for select to authenticated using (true);
revoke all on table public.boxes from anon, authenticated;
grant select on table public.boxes to anon, authenticated;

-- 아이템: slot · rarity는 lib/constants.ts AVATAR_SLOTS · ITEM_RARITIES와 같은 값. weight는 상자 안에서 뽑히는 비율
alter table public.items drop constraint items_slot_check;
alter table public.items drop column price;
alter table public.items rename column svg_url to asset_key;
alter table public.items
  add column rarity text not null default 'common',
  add column weight integer not null default 10,
  add column box_key text references public.boxes (key) on delete set null,
  add column is_starter boolean not null default false;
alter table public.items
  add constraint items_slot_check check (slot in ('head', 'top', 'bottom', 'pet', 'background')),
  add constraint items_rarity_check check (rarity in ('common', 'rare', 'legendary')),
  add constraint items_weight_check check (weight > 0),
  add constraint items_starter_not_in_box check (not (is_starter and box_key is not null)),
  add constraint items_slot_asset_key_key unique (slot, asset_key);
create index items_box_key_idx on public.items (box_key);

-- 착용 상태는 avatar_config에만 둔다
alter table public.user_items drop column equipped;

-- 다른 사람 행은 이미 정책으로 막혀 있고, 이제 본인도 avatar_config를 직접 쓰지 못한다
revoke update (avatar_config) on table public.profiles from authenticated;

-- 상자 열기: 판매 기간 · 잔액 확인 → 아직 없는 아이템 중 weight 비율로 1개 → 코인 차감 · 기록 · 보유 추가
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
  v_item public.items%rowtype;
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

  -- 여러 번 빠르게 눌러도 잔액을 한 번씩 차례로 확인하도록 프로필 행을 잠근다
  select coins into v_coins from public.profiles where id = v_uid for update;
  if not found then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;
  if v_coins < v_box.price then
    raise exception 'not enough coins';
  end if;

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

  update public.profiles set coins = coins - v_box.price where id = v_uid;
  insert into public.wallet_transactions (user_id, amount, currency, reason, ref_id)
  values (v_uid, -v_box.price, 'coin', 'purchase', v_item.id);
  insert into public.user_items (user_id, item_id) values (v_uid, v_item.id);

  return jsonb_build_object(
    'item_id', v_item.id,
    'slot', v_item.slot,
    'name', v_item.name,
    'asset_key', v_item.asset_key,
    'rarity', v_item.rarity,
    'coins', v_coins - v_box.price
  );
end;
$$;

-- 착용 저장: 머리 · 상의 · 하의 · 배경은 꼭, 펫은 골랐을 때만. 무료 기본 아이템이거나 가진 아이템만 받는다
create or replace function public.save_avatar(p_config jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_slot text;
  v_key text;
  v_config jsonb := '{}'::jsonb;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_config is null or jsonb_typeof(p_config) <> 'object' then
    raise exception 'invalid avatar' using errcode = '22023';
  end if;

  foreach v_slot in array array['head', 'top', 'bottom', 'background', 'pet'] loop
    v_key := p_config ->> v_slot;
    if v_key is null then
      if v_slot = 'pet' then
        continue;
      end if;
      raise exception 'invalid avatar' using errcode = '22023';
    end if;
    if not exists (
      select 1 from public.items i
      where i.slot = v_slot
        and i.asset_key = v_key
        and (i.is_starter or exists (select 1 from public.user_items u where u.user_id = v_uid and u.item_id = i.id))
    ) then
      raise exception 'item not owned' using errcode = '42501';
    end if;
    v_config := v_config || jsonb_build_object(v_slot, v_key);
  end loop;

  update public.profiles set avatar_config = v_config where id = v_uid;
  return v_config;
end;
$$;

revoke execute on function public.open_box(text), public.save_avatar(jsonb) from public, anon;
grant execute on function public.open_box(text), public.save_avatar(jsonb) to authenticated;

-- 상자 2종
insert into public.boxes (key, name, price, sort_order) values
  ('outfit', '꾸미기 상자', 150, 1),
  ('pet', '펫 상자', 500, 2);

-- 블록 캐릭터 18명: 텍스처 하나가 머리 · 상의 · 하의 세 아이템이 된다. b · c · e는 처음부터 쓰는 무료 기본
insert into public.items (slot, name, asset_key, rarity, weight, box_key, is_starter)
select part.slot,
       c.name || ' ' || part.label,
       'texture-' || c.letter,
       c.rarity,
       case c.rarity when 'legendary' then 1 when 'rare' then 4 else 10 end,
       case when c.starter then null else 'outfit' end,
       c.starter
from (values
  ('a', '탐험가', 'common', false),
  ('b', '정비공', 'common', true),
  ('c', '게이머', 'common', true),
  ('d', '테스트 더미', 'rare', false),
  ('e', '주근깨 소녀', 'common', true),
  ('f', '대학생', 'common', false),
  ('g', '빨강 로봇', 'legendary', false),
  ('h', '보라 로봇', 'legendary', false),
  ('i', '교수님', 'common', false),
  ('j', '경찰관', 'rare', false),
  ('k', '목장 주인', 'common', false),
  ('l', '고블린', 'rare', false),
  ('m', '레인저', 'common', false),
  ('n', '기모노 소녀', 'common', false),
  ('o', '오크 전사', 'legendary', false),
  ('p', '해적 선장', 'rare', false),
  ('q', '회사원', 'common', false),
  ('r', '닌자', 'rare', false)
) as c(letter, name, rarity, starter)
cross join (values ('head', '머리'), ('top', '상의'), ('bottom', '하의')) as part(slot, label);

-- 배경: 디자인 토큰 색. 라벤더 · 구름은 무료 기본
insert into public.items (slot, name, asset_key, rarity, weight, box_key, is_starter) values
  ('background', '라벤더 배경', 'bg-lavender', 'common', 10, null, true),
  ('background', '구름 배경', 'bg-cloud', 'common', 10, null, true),
  ('background', '하늘 배경', 'bg-sky', 'common', 10, 'outfit', false),
  ('background', '민트 배경', 'bg-mint', 'common', 10, 'outfit', false),
  ('background', '레몬 배경', 'bg-lemon', 'common', 10, 'outfit', false),
  ('background', '복숭아 배경', 'bg-peach', 'common', 10, 'outfit', false),
  ('background', '벚꽃 배경', 'bg-blossom', 'common', 10, 'outfit', false);

-- 펫 24종(cube-pets 미리보기 이미지)
insert into public.items (slot, name, asset_key, rarity, weight, box_key)
select 'pet', p.name, 'animal-' || p.key, p.rarity,
       case p.rarity when 'legendary' then 1 when 'rare' then 4 else 10 end, 'pet'
from (values
  ('beaver', '비버', 'common'),
  ('bee', '꿀벌', 'common'),
  ('bunny', '토끼', 'common'),
  ('cat', '고양이', 'common'),
  ('caterpillar', '애벌레', 'common'),
  ('chick', '병아리', 'common'),
  ('cow', '젖소', 'common'),
  ('crab', '게', 'common'),
  ('deer', '사슴', 'common'),
  ('dog', '강아지', 'common'),
  ('elephant', '코끼리', 'rare'),
  ('fish', '물고기', 'common'),
  ('fox', '여우', 'common'),
  ('giraffe', '기린', 'rare'),
  ('hog', '멧돼지', 'common'),
  ('koala', '코알라', 'rare'),
  ('lion', '사자', 'legendary'),
  ('monkey', '원숭이', 'common'),
  ('panda', '판다', 'legendary'),
  ('parrot', '앵무새', 'rare'),
  ('penguin', '펭귄', 'rare'),
  ('pig', '돼지', 'common'),
  ('polar', '북극곰', 'legendary'),
  ('tiger', '호랑이', 'rare')
) as p(key, name, rarity);
