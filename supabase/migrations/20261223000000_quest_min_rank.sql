-- Trainings erst ab ihrem Mindestrang spielbar (quests.min_tier_code).

-- Rang in einem Bereich. Kombis haben keine eigenen Prüfungen: es zählt der niedrigere Rang der Basis-Bereiche.
create or replace function _player_rank(p_user uuid, p_track text) returns text language sql stable as $$
  select substr('EDCBAS', coalesce(min(rank_index(coalesce(nullif(p.current_tier_code, ''), 'E'))), 1), 1)
  from tracks t
  cross join lateral unnest(case when t.category = 'combo' then t.unlock_requires else array[t.id] end) as b(track_id)
  left join player_track_progress p on p.user_id = p_user and p.track_id = b.track_id
  where t.id = p_track
$$;

-- Vom GM angelegte Quests sind immer spielbar
create or replace function _quest_unlocked(p_user uuid, p_quest quests) returns boolean language sql stable as $$
  select p_quest.is_custom or rank_index(_player_rank(p_user, p_quest.recommended_track_ids[1])) >= rank_index(p_quest.min_tier_code)
$$;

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
    if not _quest_unlocked(v_user, q) then continue; end if;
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
  if not _quest_unlocked(v_user, v_q) then raise exception 'Dieses Training ist erst ab Rang % spielbar', v_q.min_tier_code; end if;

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

revoke execute on function _quest_unlocked(uuid, quests) from public, anon, authenticated;
