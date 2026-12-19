-- Arise: Spiellogik als RPC-Funktionen (security definer, prüfen auth.uid() selbst)

alter table daily_status add column alt_daily_quest_id text references daily_quests (id);

create or replace function local_today() returns date
language sql stable as $$
  select (now() at time zone (select timezone from app_config where id = 1))::date
$$;

create or replace function streak_multiplier(p_days int) returns numeric
language sql stable as $$
  select coalesce(
    (select (t ->> 'multiplier')::numeric
       from app_config c, jsonb_array_elements(c.streak_tiers_json) t
      where c.id = 1 and (t ->> 'minDays')::int <= p_days
      order by (t ->> 'minDays')::int desc limit 1),
    1.0)
$$;

create or replace function level_from_xp(p_xp int) returns int
language plpgsql stable as $$
declare
  v_exp numeric := (select xp_exponent from app_config where id = 1);
  v_level int := 1;
  v_rem int := greatest(p_xp, 0);
  v_need int;
begin
  loop
    v_need := floor(100 * power(v_level, v_exp));
    exit when v_rem < v_need;
    v_rem := v_rem - v_need;
    v_level := v_level + 1;
  end loop;
  return v_level;
end $$;

-- Verteilt XP gemäß Split (Prozentwerte), Rest an den größten Anteil
create or replace function split_xp(p_total int, p_split jsonb) returns jsonb
language plpgsql immutable as $$
declare
  v_sum numeric;
  v_out jsonb := '{}';
  v_assigned int := 0;
  v_largest text;
  r record;
  v int;
begin
  select sum(value::numeric) into v_sum from jsonb_each_text(p_split) where value::numeric > 0;
  if v_sum is null or v_sum = 0 then return '{}'; end if;
  for r in select key, value::numeric as pct from jsonb_each_text(p_split) where value::numeric > 0 order by value::numeric desc, key loop
    if v_largest is null then v_largest := r.key; end if;
    v := floor(p_total * r.pct / v_sum);
    v_out := v_out || jsonb_build_object(r.key, v);
    v_assigned := v_assigned + v;
  end loop;
  v_out := jsonb_set(v_out, array[v_largest], to_jsonb((v_out ->> v_largest)::int + p_total - v_assigned));
  return v_out;
end $$;

-- Interne Hilfe: XP gutschreiben und Kombi-Freischaltungen prüfen. Gibt neu freigeschaltete Tracks zurück.
create or replace function _apply_xp(p_user uuid, p_xp jsonb) returns text[]
language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_unlocked text[] := '{}';
  v_combo_level int := (select combo_unlock_level from app_config where id = 1);
begin
  for r in select key, value::int as xp from jsonb_each_text(p_xp) loop
    insert into player_track_progress (user_id, track_id, xp, unlocked_at)
    values (p_user, r.key, r.xp, now())
    on conflict (user_id, track_id) do update set xp = player_track_progress.xp + excluded.xp;
  end loop;

  for r in
    select t.id from tracks t
     where t.category = 'combo'
       and not exists (select 1 from player_track_progress p where p.user_id = p_user and p.track_id = t.id and p.unlocked_at is not null)
       and (select count(*) from player_track_progress p
             where p.user_id = p_user and p.track_id = any (t.unlock_requires)
               and level_from_xp(p.xp) >= v_combo_level) = cardinality(t.unlock_requires)
  loop
    insert into player_track_progress (user_id, track_id, xp, unlocked_at)
    values (p_user, r.id, 0, now())
    on conflict (user_id, track_id) do update set unlocked_at = now();
    v_unlocked := v_unlocked || r.id;
  end loop;
  return v_unlocked;
end $$;

-- Tage seit der letzten Auswertung abschließen (Freeze, Pause, Verpasst) und heutigen Daily anlegen.
create or replace function sync_days() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_today date := local_today();
  v_cfg app_config;
  v_start date;
  v_day date;
  v_prev int;
  v_state text;
  v_freezes int := 0;
  v_missed int := 0;
  v_ex text;
  v_goal text;
begin
  if v_user is null then raise exception 'Nicht angemeldet'; end if;
  select * into v_cfg from app_config where id = 1;

  select coalesce(max(date) + 1, null) into v_start from daily_status where user_id = v_user and state <> 'open';
  if v_start is null then
    select min(date) into v_start from daily_status where user_id = v_user;
  end if;
  v_start := coalesce(v_start, v_today);

  v_day := v_start;
  while v_day < v_today loop
    select coalesce((select streak_after from daily_status where user_id = v_user and date = v_day - 1), 0) into v_prev;
    if exists (select 1 from daily_status where user_id = v_user and date = v_day and state = 'done') then
      v_day := v_day + 1; continue;
    end if;

    if exists (select 1 from pause_days where user_id = v_user and date = v_day) then
      v_state := 'paused';
    elsif v_cfg.auto_freeze_enabled and v_prev > 0 and exists (select 1 from inventory where user_id = v_user and item_key = 'streak_freeze' and quantity > 0) then
      update inventory set quantity = quantity - 1 where user_id = v_user and item_key = 'streak_freeze';
      v_state := 'freeze'; v_freezes := v_freezes + 1;
    else
      v_state := 'missed';
      if v_prev > 0 then v_missed := v_missed + 1; end if;
    end if;

    insert into daily_status (user_id, date, state, streak_after)
    values (v_user, v_day, v_state, case when v_state = 'missed' then 0 else v_prev end)
    on conflict (user_id, date) do update set state = excluded.state, streak_after = excluded.streak_after;
    v_day := v_day + 1;
  end loop;

  -- Heutige Daily-Auswahl: eine Übung + ein Tagesziel, rotierend nach Datum
  select id into v_ex from daily_quests where active and kind = 'exercise' order by id
    offset (v_today - date '2026-01-01') % greatest((select count(*) from daily_quests where active and kind = 'exercise'), 1) limit 1;
  select id into v_goal from daily_quests where active and kind = 'goal' and check_source in ('manual', 'calorie_log') order by id
    offset (v_today - date '2026-01-01') % greatest((select count(*) from daily_quests where active and kind = 'goal' and check_source in ('manual', 'calorie_log')), 1) limit 1;

  insert into daily_status (user_id, date, daily_quest_id, alt_daily_quest_id, state, streak_after)
  values (v_user, v_today, v_ex, v_goal, 'open',
          coalesce((select streak_after from daily_status where user_id = v_user and date = v_today - 1), 0))
  on conflict (user_id, date) do nothing;

  return jsonb_build_object('freezes_used', v_freezes, 'streak_lost', v_missed > 0);
end $$;

-- Aktuelle Serie (heute erledigt zählt mit)
create or replace function current_streak(p_user uuid default auth.uid()) returns int
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select streak_after from daily_status where user_id = p_user and date = local_today() and state = 'done'),
    (select streak_after from daily_status where user_id = p_user and date = local_today() - 1),
    0)
$$;

create or replace function complete_daily(p_daily_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_today date := local_today();
  v_row daily_status;
  v_dq daily_quests;
  v_cfg app_config;
  v_streak int;
  v_mult numeric;
  v_points int;
  v_xp jsonb;
  v_unlocked text[];
begin
  perform sync_days();
  select * into v_cfg from app_config where id = 1;
  select * into v_row from daily_status where user_id = v_user and date = v_today for update;
  if v_row.state = 'done' then raise exception 'Daily heute schon erledigt'; end if;
  if p_daily_id is distinct from v_row.daily_quest_id and p_daily_id is distinct from v_row.alt_daily_quest_id then
    raise exception 'Diese Daily ist heute nicht verfügbar';
  end if;
  select * into v_dq from daily_quests where id = p_daily_id;

  v_streak := coalesce((select streak_after from daily_status where user_id = v_user and date = v_today - 1), 0) + 1;
  v_mult := least(streak_multiplier(v_streak), v_cfg.multiplier_cap);
  v_points := round(v_cfg.daily_points * v_mult);
  v_xp := split_xp(v_cfg.daily_xp, v_dq.track_xp_splits_json);

  update daily_status set state = 'done', streak_after = v_streak, completed_at = now(), daily_quest_id = p_daily_id
   where user_id = v_user and date = v_today;
  insert into points_ledger (user_id, delta, reason, ref_id) values (v_user, v_points, 'daily', p_daily_id);
  v_unlocked := _apply_xp(v_user, v_xp);

  return jsonb_build_object('points', v_points, 'xp', v_xp, 'streak', v_streak, 'multiplier', v_mult, 'unlocked', v_unlocked);
end $$;

create or replace function complete_quest(p_quest_id text, p_duration_sec int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_q quests;
  v_cfg app_config;
  v_streak int;
  v_mult numeric;
  v_points int;
  v_xp jsonb;
  v_unlocked text[];
begin
  if v_user is null then raise exception 'Nicht angemeldet'; end if;
  perform sync_days();
  select * into v_cfg from app_config where id = 1;
  select * into v_q from quests where id = p_quest_id and active and (assigned_to is null or assigned_to = v_user);
  if not found then raise exception 'Quest nicht verfügbar'; end if;

  v_streak := current_streak(v_user);
  v_mult := least(streak_multiplier(v_streak) * v_q.bonus_multiplier, v_cfg.multiplier_cap);
  v_points := round(v_q.base_points * v_mult);
  v_xp := split_xp(v_q.total_xp, v_q.track_xp_splits_json);

  insert into quest_logs (user_id, quest_id, duration_sec, xp_awarded_json, points_awarded, applied_multiplier)
  values (v_user, p_quest_id, p_duration_sec, v_xp, v_points, v_mult);
  insert into points_ledger (user_id, delta, reason, ref_id) values (v_user, v_points, 'quest', p_quest_id);
  v_unlocked := _apply_xp(v_user, v_xp);

  -- Ad-hoc-Quests sind einmalig
  if v_q.is_custom then update quests set active = false where id = p_quest_id; end if;

  return jsonb_build_object('points', v_points, 'xp', v_xp, 'multiplier', v_mult, 'unlocked', v_unlocked);
end $$;

-- Boss-Gate selbst bestätigen (Vertrauensprinzip). Prüft Mindestlevel und ggf. Gewicht.
create or replace function pass_gate(p_track_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_prog player_track_progress;
  v_next track_tiers;
  v_prof profiles;
  v_avg numeric;
  v_target numeric;
  v_order int;
begin
  select * into v_prog from player_track_progress where user_id = v_user and track_id = p_track_id;
  if not found and exists (select 1 from tracks where id = p_track_id and category = 'base') then
    insert into player_track_progress (user_id, track_id, unlocked_at) values (v_user, p_track_id, now()) returning * into v_prog;
  end if;
  if v_prog.user_id is null then raise exception 'Track nicht freigeschaltet'; end if;

  select rank_order into v_order from track_tiers where track_id = p_track_id and tier_code = v_prog.current_tier_code;
  select * into v_next from track_tiers where track_id = p_track_id and rank_order = coalesce(v_order, 0) + 1;
  if not found then raise exception 'Höchster Rang bereits erreicht'; end if;
  if level_from_xp(v_prog.xp) < v_next.min_level then
    raise exception 'Dafür brauchst du Level %', v_next.min_level;
  end if;

  if v_next.metric_type = 'weight_avg_7d' then
    select * into v_prof from profiles where id = v_user;
    if v_prof.start_weight_kg is null or v_prof.target_weight_kg is null then
      raise exception 'Start- und Zielgewicht fehlen noch';
    end if;
    v_target := round(v_prof.start_weight_kg - (v_next.rank_order - 1) / 5.0 * (v_prof.start_weight_kg - v_prof.target_weight_kg), 1);
    select round(avg(weight_kg), 1) into v_avg from health_metrics
     where user_id = v_user and weight_kg is not null and date between local_today() - 6 and local_today();
    if v_avg is null or v_avg > v_target then
      raise exception '7-Tage-Schnitt muss bei höchstens % kg liegen', v_target;
    end if;
  end if;

  update player_track_progress set current_tier_code = v_next.tier_code where user_id = v_user and track_id = p_track_id;
  insert into gate_attempts (user_id, track_id, tier_code) values (v_user, p_track_id, v_next.tier_code);
  if v_next.reward_points > 0 then
    insert into points_ledger (user_id, delta, reason, ref_id) values (v_user, v_next.reward_points, 'gate', p_track_id || ':' || v_next.tier_code);
  end if;
  return jsonb_build_object('tier', v_next.tier_code, 'points', v_next.reward_points);
end $$;

-- ---------------------------------------------------------------- Shop
create or replace function item_price(p_item shop_items) returns int
language sql stable as $$
  select coalesce(p_item.manual_price,
    (ceil((coalesce(p_item.calories, 0) * c.kcal_factor + coalesce(p_item.prep_time_min, 0) * c.time_factor) / c.price_rounding_step) * c.price_rounding_step)::int)
  from app_config c where c.id = 1
$$;

create or replace function place_order(p_item_id uuid, p_note text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_item shop_items;
  v_price int;
  v_balance int;
  v_order uuid;
begin
  if v_user is null then raise exception 'Nicht angemeldet'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  select * into v_item from shop_items where id = p_item_id and active;
  if not found then raise exception 'Artikel nicht verfügbar'; end if;
  v_price := item_price(v_item);
  select coalesce(sum(delta), 0) into v_balance from points_ledger where user_id = v_user;
  if v_balance < v_price then raise exception 'Es fehlen % Punkte', v_price - v_balance; end if;

  insert into orders (user_id, item_id, points_paid, kcal_snapshot, title_snapshot, note,
                      status)
  values (v_user, p_item_id, v_price, v_item.calories, v_item.title, p_note,
          case when v_item.type = 'system_item' then 'completed' else 'ordered' end)
  returning id into v_order;
  insert into points_ledger (user_id, delta, reason, ref_id) values (v_user, -v_price, 'order', v_order::text);

  -- App-Items wirken sofort
  if v_item.type = 'system_item' and v_item.system_key is not null then
    insert into inventory (user_id, item_key, quantity) values (v_user, v_item.system_key, 1)
    on conflict (user_id, item_key) do update set quantity = inventory.quantity + 1;
  end if;
  return v_order;
end $$;

create or replace function set_order_status(p_order_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_order orders;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found then raise exception 'Bestellung nicht gefunden'; end if;
  if v_order.status in ('completed', 'cancelled') then raise exception 'Bestellung ist bereits abgeschlossen'; end if;

  if is_admin() then
    null;
  elsif v_order.user_id = auth.uid() and p_status = 'cancelled' and v_order.status = 'ordered' then
    null;
  else
    raise exception 'Keine Berechtigung';
  end if;

  update orders set status = p_status, updated_at = now() where id = p_order_id;
  if p_status = 'cancelled' then
    insert into points_ledger (user_id, delta, reason, ref_id) values (v_order.user_id, v_order.points_paid, 'refund', p_order_id::text);
  end if;
end $$;

create or replace function log_order_calories(p_order_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_order orders;
begin
  select * into v_order from orders where id = p_order_id and user_id = auth.uid() and status = 'completed';
  if not found then raise exception 'Bestellung nicht verfügbar'; end if;
  if v_order.kcal_snapshot is null then raise exception 'Keine Kalorienangabe'; end if;
  if exists (select 1 from calorie_logs where order_id = p_order_id) then raise exception 'Bereits eingetragen'; end if;
  insert into calorie_logs (user_id, date, label, kcal, source, order_id)
  values (v_order.user_id, local_today(), v_order.title_snapshot, v_order.kcal_snapshot, 'order', p_order_id);
end $$;

-- GM: Punkte manuell gutschreiben oder abziehen
create or replace function admin_adjust_points(p_user uuid, p_delta int, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Keine Berechtigung'; end if;
  insert into points_ledger (user_id, delta, reason) values (p_user, p_delta, coalesce(nullif(p_reason, ''), 'gm'));
end $$;

-- Ausführungsrechte
revoke execute on function _apply_xp(uuid, jsonb) from public, anon, authenticated;
grant execute on function sync_days(), current_streak(uuid), complete_daily(text), complete_quest(text, int),
  pass_gate(text), place_order(uuid, text), set_order_status(uuid, text), log_order_calories(uuid),
  admin_adjust_points(uuid, int, text), level_from_xp(int), streak_multiplier(int), local_today()
  to authenticated;
