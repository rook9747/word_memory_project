-- 다 모은 상자는 잔액과 상관없이 'box empty'를 알리도록 추첨을 잔액 확인보다 앞에 둔다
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

  -- 여러 번 빠르게 눌러도 잔액 · 보유를 한 번씩 차례로 확인하도록 프로필 행을 잠근다
  select coins into v_coins from public.profiles where id = v_uid for update;
  if not found then
    raise exception 'profile not found' using errcode = 'P0002';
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

  if v_coins < v_box.price then
    raise exception 'not enough coins';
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

revoke execute on function public.open_box(text) from public, anon;
grant execute on function public.open_box(text) to authenticated;
