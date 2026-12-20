-- Plan v3.0: Fangen, Team und Main-Pokémon.
-- Regeln (mit Gabriel abgestimmt, 20.12.2026):
--  * Geschaffte Quest = das angezeigte Pokémon wird immer gefangen. Begegnung je Quest und Tag fest ausgewürfelt.
--  * Pool: aktive Pokémon, die im Bereich der Quest fangbar sind. Eigener Rang 70 %, niedrigere 20 %, nächsthöherer 10 %,
--    Legendäre (S) nur auf Rang S. Noch nicht gefangene haben dreifaches Gewicht.
--  * Qualität = Rang der Spielerin im Bereich beim Fang. Höchstlevel E20 D35 C50 B65 A80 S100.
--    Pro Art ein Eintrag: höherer Rang hebt das Höchstlevel, das Level bleibt. Zähler für Fänge.
--  * Doppelter Fang ohne Verbesserung: Kampf-Pokémon bekommt 20 % Bonus-XP.
--  * Shiny: Quest ab 30 Min. oder Rang ab C -> 10 %; bestandenes Boss-Gate -> garantiertes Shiny aus dem Pool.
--  * Kampf-Pokémon = Team-Slot des Quest-Bereichs, bekommt die Quest-XP. Main = Slot des Hauptfokus, bekommt Daily-XP.

alter table tracks add column element text, add column partner_dex int;
update tracks set element = v.e, partner_dex = v.d from (values
  ('track_strength', 'fire', 136), ('track_endurance', 'electric', 135), ('track_weightloss', 'psychic', 196),
  ('combo_str_end', 'dark', 197), ('combo_str_wt', 'grass', 470), ('combo_end_wt', 'ice', 471)) as v(t, e, d)
where tracks.id = v.t;

create table user_pokemon (
  user_id uuid not null references profiles (id) on delete cascade,
  dex int not null references pokemon_species (dex),
  best_rank text not null check (best_rank in ('E', 'D', 'C', 'B', 'A', 'S')),
  max_level int not null,
  xp int not null default 0,
  caught_count int not null default 1,
  shiny_count int not null default 0,
  show_shiny boolean not null default false,
  nickname text,
  first_caught_at timestamptz not null default now(),
  last_caught_at timestamptz not null default now(),
  caught_via_quest_id text,
  primary key (user_id, dex)
);

create table user_team_slots (
  user_id uuid not null references profiles (id) on delete cascade,
  track_id text not null references tracks (id),
  dex int not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, track_id),
  foreign key (user_id, dex) references user_pokemon (user_id, dex)
);

create table daily_encounters (
  user_id uuid not null references profiles (id) on delete cascade,
  date date not null,
  quest_id text not null references quests (id) on delete cascade,
  dex int not null references pokemon_species (dex),
  shiny_chance boolean not null default false,
  primary key (user_id, date, quest_id)
);

alter table quest_logs add column fighter_dex int, add column caught_dex int, add column caught_shiny boolean not null default false;

alter table user_pokemon enable row level security;
alter table user_team_slots enable row level security;
alter table daily_encounters enable row level security;
create policy own_or_admin on user_pokemon for select to authenticated using (user_id = auth.uid() or is_admin());
create policy own_or_admin on user_team_slots for select to authenticated using (user_id = auth.uid() or is_admin());
create policy own_or_admin on daily_encounters for select to authenticated using (user_id = auth.uid() or is_admin());
grant select on user_pokemon, user_team_slots, daily_encounters to authenticated;

-- ---------------------------------------------------------------- Hilfsfunktionen
create or replace function rank_index(p_rank text) returns int language sql immutable as $$
  select coalesce(nullif(position(p_rank in 'EDCBAS'), 0), 1)
$$;

create or replace function max_level_for(p_rank text) returns int language sql immutable as $$
  select case p_rank when 'S' then 100 when 'A' then 80 when 'B' then 65 when 'C' then 50 when 'D' then 35 else 20 end
$$;

-- Rang der Spielerin in einem Bereich ('' = noch keiner -> E)
create or replace function _player_rank(p_user uuid, p_track text) returns text language sql stable as $$
  select coalesce((select nullif(current_tier_code, '') from player_track_progress where user_id = p_user and track_id = p_track), 'E')
$$;

-- Ansicht mit berechnetem Level
create view my_pokemon with (security_invoker = true) as
select u.*, least(level_from_xp(u.xp), u.max_level) as level, u.shiny_count > 0 as has_shiny
from user_pokemon u;
grant select on my_pokemon to authenticated;

-- Fängt/registriert ein Pokémon. Ergebnis: {dex, new, upgraded, shiny, rank, duplicate}
create or replace function _grant_pokemon(p_user uuid, p_dex int, p_rank text, p_shiny boolean, p_quest text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_old user_pokemon;
  v_up boolean := false;
begin
  select * into v_old from user_pokemon where user_id = p_user and dex = p_dex for update;
  if not found then
    insert into user_pokemon (user_id, dex, best_rank, max_level, shiny_count, show_shiny, caught_via_quest_id)
    values (p_user, p_dex, p_rank, max_level_for(p_rank), case when p_shiny then 1 else 0 end, p_shiny, p_quest);
    return jsonb_build_object('dex', p_dex, 'new', true, 'upgraded', false, 'shiny', p_shiny, 'rank', p_rank, 'duplicate', false);
  end if;
  v_up := rank_index(p_rank) > rank_index(v_old.best_rank);
  update user_pokemon set
    caught_count = caught_count + 1,
    shiny_count = shiny_count + case when p_shiny then 1 else 0 end,
    show_shiny = show_shiny or (p_shiny and v_old.shiny_count = 0),
    best_rank = case when v_up then p_rank else best_rank end,
    max_level = case when v_up then max_level_for(p_rank) else max_level end,
    last_caught_at = now()
  where user_id = p_user and dex = p_dex;
  return jsonb_build_object('dex', p_dex, 'new', false, 'upgraded', v_up, 'shiny', p_shiny,
    'rank', case when v_up then p_rank else v_old.best_rank end,
    'duplicate', not v_up and not (p_shiny and v_old.shiny_count = 0));
end $$;

-- XP für ein Team-Pokémon, gedeckelt am Höchstlevel. Ergebnis: {dex, xp, level_before, level_after, max_level}
create or replace function _give_pokemon_xp(p_user uuid, p_dex int, p_xp int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v user_pokemon;
  v_before int;
  v_after int;
  v_add int := greatest(p_xp, 0);
begin
  select * into v from user_pokemon where user_id = p_user and dex = p_dex for update;
  if not found then return null; end if;
  v_before := least(level_from_xp(v.xp), v.max_level);
  if v_before >= v.max_level then v_add := 0; end if;
  update user_pokemon set xp = xp + v_add where user_id = p_user and dex = p_dex;
  v_after := least(level_from_xp(v.xp + v_add), v.max_level);
  return jsonb_build_object('dex', p_dex, 'xp', v_add, 'level_before', v_before, 'level_after', v_after, 'max_level', v.max_level);
end $$;

-- Startpartner (Evoli-Entwicklungen) für jeden freigeschalteten Bereich ohne Slot
create or replace function _ensure_team(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  t tracks;
begin
  if (select role from profiles where id = p_user) is distinct from 'player' then return; end if;
  for t in select * from tracks where partner_dex is not null and (category = 'base'
      or exists (select 1 from player_track_progress p where p.user_id = p_user and p.track_id = tracks.id)) loop
    if not exists (select 1 from user_team_slots where user_id = p_user and track_id = t.id) then
      if not exists (select 1 from user_pokemon where user_id = p_user and dex = t.partner_dex) then
        perform _grant_pokemon(p_user, t.partner_dex, _player_rank(p_user, t.id), false, null);
      end if;
      insert into user_team_slots (user_id, track_id, dex) values (p_user, t.id, t.partner_dex);
    end if;
  end loop;
end $$;

-- Würfelt ein Pokémon aus dem Pool eines Bereichs
create or replace function _roll_species(p_user uuid, p_track text, p_rank text) returns int
language plpgsql security definer set search_path = public as $$
declare
  v_r int := rank_index(p_rank);
  v_dex int;
begin
  with pool as (
    select c.dex, rank_index(c.rank) as ri,
      not exists (select 1 from user_pokemon u where u.user_id = p_user and u.dex = c.dex) as fresh
    from pokemon_catalog c
    where c.active and not c.starter_family and p_track = any (c.tracks)
      and (c.rank <> 'S' or v_r = 6)
      and rank_index(c.rank) <= v_r + 1
  ), grp as (
    select ri, count(*) as n from pool group by ri
  ), w as (
    select p.dex,
      (case when p.ri = v_r then 70 when p.ri < v_r then 20.0 / (select count(*) from grp where grp.ri < v_r) else 10 end)
        / g.n * case when p.fresh then 3 else 1 end as weight
    from pool p join grp g using (ri)
  )
  select dex into v_dex from w where weight > 0
  order by -ln(greatest(random(), 1e-12)) / weight limit 1;  -- gewichtete Zufallsauswahl
  return v_dex;
end $$;

-- Heutige Begegnungen für alle sichtbaren Quests (werden beim ersten Abruf ausgewürfelt und gespeichert)
create or replace function today_encounters() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_today date := local_today();
  q quests;
  v_track text;
  v_rank text;
  v_dex int;
begin
  if v_user is null then raise exception 'Nicht angemeldet'; end if;
  perform _ensure_team(v_user);
  for q in select * from quests where active and (assigned_to is null or assigned_to = v_user) loop
    if exists (select 1 from daily_encounters where user_id = v_user and date = v_today and quest_id = q.id) then continue; end if;
    v_track := q.recommended_track_ids[1];
    if v_track is null then continue; end if;
    v_rank := _player_rank(v_user, v_track);
    v_dex := _roll_species(v_user, v_track, v_rank);
    if v_dex is null then continue; end if;
    insert into daily_encounters (user_id, date, quest_id, dex, shiny_chance)
    values (v_user, v_today, q.id, v_dex, q.est_duration_min >= 30 or rank_index(v_rank) >= 3)
    on conflict do nothing;
  end loop;
  return coalesce((select jsonb_object_agg(quest_id, jsonb_build_object('dex', dex, 'shiny_chance', shiny_chance))
    from daily_encounters where user_id = v_user and date = v_today), '{}'::jsonb);
end $$;

-- ---------------------------------------------------------------- Team
create or replace function set_team_slot(p_track_id text, p_dex int) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_el text;
begin
  select element into v_el from tracks where id = p_track_id;
  if v_el is null then raise exception 'Unbekannter Bereich'; end if;
  if not exists (select 1 from user_team_slots where user_id = v_user and track_id = p_track_id) then
    raise exception 'Bereich noch nicht freigeschaltet';
  end if;
  if not exists (select 1 from user_pokemon where user_id = v_user and dex = p_dex) then raise exception 'Pokémon nicht gefangen'; end if;
  if not exists (select 1 from pokemon_species s where s.dex = p_dex and (v_el in (s.type1, s.type2)
      or s.dex = (select partner_dex from tracks where id = p_track_id))) then
    raise exception 'Dieses Pokémon passt nicht zu diesem Element';
  end if;
  update user_team_slots set dex = p_dex, updated_at = now() where user_id = v_user and track_id = p_track_id;
end $$;

create or replace function set_show_shiny(p_dex int, p_show boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update user_pokemon set show_shiny = p_show and shiny_count > 0 where user_id = auth.uid() and dex = p_dex;
end $$;

-- ---------------------------------------------------------------- Abschlüsse mit Pokémon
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
  v_track text;
  v_enc daily_encounters;
  v_rank text;
  v_shiny boolean := false;
  v_catch jsonb;
  v_fighter int;
  v_fight jsonb;
  v_bonus int := 0;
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

  insert into points_ledger (user_id, delta, reason, ref_id) values (v_user, v_points, 'quest', p_quest_id);
  v_unlocked := _apply_xp(v_user, v_xp);

  -- Pokémon: Begegnung fangen, Kampf-Pokémon leveln
  v_track := v_q.recommended_track_ids[1];
  perform today_encounters();
  select * into v_enc from daily_encounters where user_id = v_user and date = local_today() and quest_id = p_quest_id;
  if found then
    v_rank := _player_rank(v_user, v_track);
    v_shiny := v_enc.shiny_chance and random() < 0.10;
    v_catch := _grant_pokemon(v_user, v_enc.dex, v_rank, v_shiny, p_quest_id);
    if (v_catch ->> 'duplicate')::boolean then v_bonus := round(v_q.total_xp * 0.2); end if;
  end if;
  select dex into v_fighter from user_team_slots where user_id = v_user and track_id = v_track;
  if v_fighter is null then
    select s.dex into v_fighter from user_team_slots s join profiles p on p.id = s.user_id
     where s.user_id = v_user and s.track_id = p.primary_track_id;
  end if;
  if v_fighter is not null then v_fight := _give_pokemon_xp(v_user, v_fighter, v_q.total_xp + v_bonus); end if;

  insert into quest_logs (user_id, quest_id, duration_sec, xp_awarded_json, points_awarded, applied_multiplier, fighter_dex, caught_dex, caught_shiny)
  values (v_user, p_quest_id, p_duration_sec, v_xp, v_points, v_mult, v_fighter, (v_catch ->> 'dex')::int, v_shiny);

  if v_q.is_custom then update quests set active = false where id = p_quest_id; end if;

  return jsonb_build_object('points', v_points, 'xp', v_xp, 'multiplier', v_mult, 'unlocked', v_unlocked,
    'catch', v_catch, 'fighter', v_fight, 'bonus_xp', v_bonus);
end $$;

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
  v_main int;
  v_fight jsonb;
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

  -- Main-Pokémon (Slot des Hauptfokus) bekommt die Daily-XP
  perform _ensure_team(v_user);
  select s.dex into v_main from user_team_slots s join profiles p on p.id = s.user_id
   where s.user_id = v_user and s.track_id = p.primary_track_id;
  if v_main is not null then v_fight := _give_pokemon_xp(v_user, v_main, v_cfg.daily_xp); end if;

  return jsonb_build_object('points', v_points, 'xp', v_xp, 'streak', v_streak, 'multiplier', v_mult, 'unlocked', v_unlocked, 'fighter', v_fight);
end $$;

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
  v_dex int;
  v_catch jsonb;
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

  -- Belohnung: garantiertes Shiny aus dem Pool des neuen Rangs
  perform _ensure_team(v_user);
  v_dex := _roll_species(v_user, p_track_id, v_next.tier_code);
  if v_dex is not null then v_catch := _grant_pokemon(v_user, v_dex, v_next.tier_code, true, null); end if;

  return jsonb_build_object('tier', v_next.tier_code, 'points', v_next.reward_points, 'catch', v_catch);
end $$;

create or replace function admin_reset_player(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Keine Berechtigung'; end if;
  if (select role from profiles where id = p_user) <> 'player' then raise exception 'Nur Spielerinnen-Konten können zurückgesetzt werden'; end if;
  delete from calorie_logs where user_id = p_user;
  delete from calorie_favorites where user_id = p_user;
  delete from health_metrics where user_id = p_user;
  delete from orders where user_id = p_user;
  delete from points_ledger where user_id = p_user;
  delete from inventory where user_id = p_user;
  delete from quest_logs where user_id = p_user;
  delete from gate_attempts where user_id = p_user;
  delete from daily_encounters where user_id = p_user;
  delete from user_team_slots where user_id = p_user;
  delete from user_pokemon where user_id = p_user;
  delete from player_track_progress where user_id = p_user;
  delete from daily_status where user_id = p_user;
  delete from pause_days where user_id = p_user;
  delete from quests where assigned_to = p_user;
  update profiles set primary_track_id = null, active_theme_id = 'trainer_edition', dynamic_track_skin_enabled = true where id = p_user;
end $$;

-- Interne Helfer nicht direkt aufrufbar
revoke execute on function _grant_pokemon(uuid, int, text, boolean, text), _give_pokemon_xp(uuid, int, int), _ensure_team(uuid),
  _roll_species(uuid, text, text) from public, anon, authenticated;
grant execute on function today_encounters(), set_team_slot(text, int), set_show_shiny(int, boolean) to authenticated;
