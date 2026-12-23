-- Fangen, Team, Main-Pokémon (läuft nach dem Reset der Spielerin)
set test.uid = '00000000-0000-0000-0000-000000000002'; set role authenticated;
do $$
declare r jsonb; e jsonb; v_dex int; v_lvl int;
begin
  e := today_encounters();
  assert e ? 'str_20', 'Begegnung für Kraft-Quest ausgewürfelt';
  assert (select count(*) from user_team_slots) = 8, 'acht Startpartner im Team';
  assert (select dex from user_team_slots where track_id = 'track_strength') = 197, 'Nachtara im Kraft-Slot';
  assert (select max_level from user_pokemon where dex = 197) = 20, 'Startpartner Rang E, Höchstlevel 20';
  assert today_encounters() = e, 'Begegnungen bleiben am selben Tag gleich';
  v_dex := (e -> 'str_20' ->> 'dex')::int;
  assert exists (select 1 from pokemon_catalog where dex = v_dex and 'track_strength' = any (tracks)), 'Begegnung passt zum Bereich';

  r := complete_quest('str_20', 1200);
  assert (r -> 'catch' ->> 'dex')::int = v_dex, 'angezeigtes Pokémon gefangen';
  assert (r -> 'catch' ->> 'new')::boolean, 'neu im Pokédex';
  assert (r -> 'fighter' ->> 'dex')::int = 197, 'Nachtara kämpft';
  assert (r -> 'fighter' ->> 'xp')::int = 155, 'Kampf-Pokémon bekommt Quest-XP';

  -- Doppelter Fang -> Bonus-XP
  r := complete_quest('str_20', 1200);
  assert (r -> 'catch' ->> 'duplicate')::boolean, 'Duplikat erkannt';
  assert (r ->> 'bonus_xp')::int = 31, '20 % Bonus-XP';
  assert (select caught_count from user_pokemon where dex = v_dex) = 2, 'Fangzähler';

  -- Team: falsches Element abgelehnt
  begin
    perform set_team_slot('track_strength', 135);
    assert false, 'Blitza passt nicht in den Unlicht-Slot';
  exception when raise_exception then null;
  end;
  -- Hauptfokus + Daily -> Main bekommt XP
  update profiles set primary_track_id = 'track_endurance' where id = auth.uid();
  perform sync_days();
  r := complete_daily((select daily_quest_id from daily_status where date = local_today()));
  assert (r -> 'fighter' ->> 'dex')::int = 134, 'Aquana ist Main und bekommt Daily-XP';
  begin
    insert into user_pokemon (user_id, dex, best_rank, max_level) values (auth.uid(), 150, 'S', 100);
    assert false, 'direktes Eintragen verboten';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Rang-Aufstieg: höherer Rang beim Fang hebt Höchstlevel, Level bleibt
reset role;
update player_track_progress set current_tier_code = 'C' where user_id = '00000000-0000-0000-0000-000000000002' and track_id = 'track_strength';
update daily_encounters set dex = 58 where user_id = '00000000-0000-0000-0000-000000000002' and quest_id = 'str_05';
insert into user_pokemon (user_id, dex, best_rank, max_level, xp) values ('00000000-0000-0000-0000-000000000002', 58, 'E', 20, 100000);
set role authenticated;
do $$
declare r jsonb;
begin
  r := complete_quest('str_05', 300);
  assert (r -> 'catch' ->> 'upgraded')::boolean, 'Fukano verbessert';
  assert (select max_level from user_pokemon where dex = 58) = 50, 'Höchstlevel jetzt 50 (Rang C)';
  assert (select level from my_pokemon where dex = 58) = 20 or (select level from my_pokemon where dex = 58) > 20, 'Level bleibt erhalten';
  perform set_team_slot('track_weightloss', 58);
  assert (select dex from user_team_slots where track_id = 'track_weightloss') = 58, 'Fukano (Feuer) in den Fatburner-Slot';
end $$;
reset role;

-- Pool: auf Rang E nie Legendäre, nie Evoli-Familie
do $$
declare i int; d int;
begin
  for i in 1..300 loop
    d := _roll_species('00000000-0000-0000-0000-000000000002', 'track_strength', 'E');
    assert (select rank from pokemon_catalog where dex = d) in ('E', 'D'), 'Rang E: nur E und D';
    assert not (select starter_family from pokemon_catalog where dex = d), 'keine Evoli-Familie im Pool';
  end loop;
  for i in 1..100 loop
    d := _roll_species('00000000-0000-0000-0000-000000000002', 'track_strength', 'A');
    assert (select rank from pokemon_catalog where dex = d) <> 'S', 'Rang A: keine Legendären';
  end loop;
end $$;

-- Boss-Gate -> garantiertes Shiny
set test.uid = '00000000-0000-0000-0000-000000000002'; set role authenticated;
do $$
declare r jsonb;
begin
  r := pass_gate('track_endurance');
  assert (r -> 'catch' ->> 'shiny')::boolean, 'Gate gibt Shiny';
  assert (select shiny_count from user_pokemon where dex = (r -> 'catch' ->> 'dex')::int) >= 1, 'Shiny gezählt';
end $$;
reset role;

-- Kombi-Rang = niedrigerer Rang der Startbereiche. Trainings erst nach Freischaltung der Kombi.
do $$
declare
  u uuid := '00000000-0000-0000-0000-000000000002';
  v_q quests;
  v_new text[];
begin
  select * into v_q from quests where id = 'cse_10';
  assert v_q.recommended_track_ids[1] = 'combo_str_wt' and v_q.min_tier_code = 'D', 'Challenge ab D';
  insert into player_track_progress (user_id, track_id, xp) values (u, 'track_weightloss', 0) on conflict do nothing;
  update player_track_progress set current_tier_code = 'C' where user_id = u and track_id = 'track_strength';
  update player_track_progress set current_tier_code = 'E' where user_id = u and track_id = 'track_weightloss';
  assert _player_rank(u, 'track_strength') = 'C', 'Rang im Startbereich';
  assert _player_rank(u, 'combo_str_wt') = 'E', 'Kombi: niedrigerer Rang';
  update player_track_progress set current_tier_code = 'D' where user_id = u and track_id = 'track_weightloss';
  assert _player_rank(u, 'combo_str_wt') = 'D', 'Kombi: Rang D';
  assert not _quest_unlocked(u, v_q), 'Rang reicht, Kombi aber noch nicht freigeschaltet';

  -- Freischaltung: Level 3 in beiden Bereichen, Ganzkörper-Challenge erst ab Level 6
  update player_track_progress set xp = 0 where user_id = u;
  v_new := _apply_xp(u, '{"track_strength": 400, "track_core": 400, "track_weightloss": 300}');
  assert v_new = array['combo_str_core'], 'nur Beine und Po, Fatburner fehlt noch XP';
  v_new := _apply_xp(u, '{"track_weightloss": 100}');
  assert v_new = array['combo_wt_core'], 'Tabata frei, Challenge noch nicht';
  v_new := _apply_xp(u, '{"track_strength": 2100, "track_weightloss": 2100}');
  assert v_new = array['combo_str_wt'], 'Challenge ab Level 6';
  assert _quest_unlocked(u, v_q), 'Kombi-Training offen';
  perform _ensure_team(u);
  assert (select dex from user_team_slots where user_id = u and track_id = 'combo_str_wt') = 885, 'Grolldra als Partner geschenkt';
  assert (select count(*) from user_team_slots where user_id = u) = 11, '8 + 3 Kämpfer';
end $$;

-- Jeder Bereich: genug Trainings für den Start, Rang-E-Pool nicht leer, jedes Pokémon irgendwo fangbar, Prüfungen vollständig
do $$ declare t tracks; begin
  assert (select count(*) from tracks where category = 'base') = 8 and (select count(*) from tracks where category = 'combo') = 10, '8 + 10 Bereiche';
  assert (select count(distinct element) from tracks) = 18, 'jedes Element genau einmal';
  for t in select * from tracks loop
    assert (select count(*) from quests where recommended_track_ids[1] = t.id and min_tier_code = 'E' and not is_custom) >= case t.category when 'base' then 5 else 3 end, 'Trainings für ' || t.id;
    assert _roll_species('00000000-0000-0000-0000-000000000002', t.id, 'E') is not null, 'Pool für ' || t.id;
    assert exists (select 1 from pokemon_species where dex = t.partner_dex and t.element in (type1, type2)), 'Partner passt zu ' || t.id;
    assert t.category = 'combo' or (select count(*) from track_tiers where track_id = t.id) = 6, 'sechs Prüfungen für ' || t.id;
  end loop;
  assert not exists (select 1 from pokemon_species where cardinality(auto_tracks) = 0), 'alle Pokémon fangbar';
  assert not exists (select 1 from quests q, jsonb_object_keys(q.track_xp_splits_json) k where not exists (select 1 from tracks where id = k and category = 'base')), 'XP nur in Startbereiche';
end $$;
