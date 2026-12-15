create or replace function public.save_avatar(p_config jsonb)
 returns jsonb
 language plpgsql
 security definer
 set search_path = public
as $function$
declare
  v_uid uuid := auth.uid();
  v_config jsonb;
  v_slot text;
  v_key text;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if jsonb_typeof(p_config) is distinct from 'object' or not (p_config ?| array['character', 'background', 'dance']) then
    raise exception 'invalid avatar' using errcode = '22023';
  end if;

  select avatar_config into v_config from public.profiles where id = v_uid for update;
  if not found then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;
  v_config := case when jsonb_typeof(v_config) = 'object' then v_config else '{}'::jsonb end;

  foreach v_slot in array array['character', 'background', 'dance'] loop
    continue when not (p_config ? v_slot);
    -- 배경 · 춤은 null이면 기본값(기본 배경 · 춤 없음), 캐릭터는 비울 수 없다
    if v_slot in ('background', 'dance') and jsonb_typeof(p_config -> v_slot) = 'null' then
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
$function$;

revoke all on function public.save_avatar(jsonb) from public, anon;
grant execute on function public.save_avatar(jsonb) to authenticated;
