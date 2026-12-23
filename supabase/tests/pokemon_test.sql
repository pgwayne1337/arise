-- Fangen, Team, Main-Pokémon (läuft nach dem Reset der Spielerin)
set test.uid = '00000000-0000-0000-0000-000000000002'; set role authenticated;
do $$
declare r jsonb; e jsonb; v_dex int; v_lvl int;
begin
  e := today_encounters();
  assert e ? 'str_20', 'Begegnung für Kraft-Quest ausgewürfelt';
  assert (select count(*) from user_team_slots) = 3, 'drei Startpartner im Team';
  assert (select dex from user_team_slots where track_id = 'track_strength') = 136, 'Flamara im Kraft-Slot';
  assert (select max_level from user_pokemon where dex = 136) = 20, 'Startpartner Rang E, Höchstlevel 20';
  assert today_encounters() = e, 'Begegnungen bleiben am selben Tag gleich';
  v_dex := (e -> 'str_20' ->> 'dex')::int;
  assert exists (select 1 from pokemon_catalog where dex = v_dex and 'track_strength' = any (tracks)), 'Begegnung passt zum Bereich';

  r := complete_quest('str_20', 1200);
  assert (r -> 'catch' ->> 'dex')::int = v_dex, 'angezeigtes Pokémon gefangen';
  assert (r -> 'catch' ->> 'new')::boolean, 'neu im Pokédex';
  assert (r -> 'fighter' ->> 'dex')::int = 136, 'Flamara kämpft';
  assert (r -> 'fighter' ->> 'xp')::int = 155, 'Kampf-Pokémon bekommt Quest-XP';

  -- Doppelter Fang -> Bonus-XP
  r := complete_quest('str_20', 1200);
  assert (r -> 'catch' ->> 'duplicate')::boolean, 'Duplikat erkannt';
  assert (r ->> 'bonus_xp')::int = 31, '20 % Bonus-XP';
  assert (select caught_count from user_pokemon where dex = v_dex) = 2, 'Fangzähler';

  -- Team: falsches Element abgelehnt
  begin
    perform set_team_slot('track_strength', 135);
    assert false, 'Blitza passt nicht in den Feuer-Slot';
  exception when raise_exception then null;
  end;
  -- Hauptfokus + Daily -> Main bekommt XP
  update profiles set primary_track_id = 'track_endurance' where id = auth.uid();
  perform sync_days();
  r := complete_daily((select daily_quest_id from daily_status where date = local_today()));
  assert (r -> 'fighter' ->> 'dex')::int = 135, 'Blitza ist Main und bekommt Daily-XP';
  begin
    insert into user_pokemon (user_id, dex, best_rank, max_level) values (auth.uid(), 150, 'S', 100);
    assert false, 'direktes Eintragen verboten';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Rang-Aufstieg: höherer Rang beim Fang hebt Höchstlevel, Level bleibt
reset role;
update player_track_progress set current_tier_code = 'C' where user_id = '00000000-0000-0000-0000-000000000002' and track_id = 'track_strength';
update daily_encounters set dex = 58 where user_id = '00000000-0000-0000-0000-000000000002' and quest_id = 'str_10';
insert into user_pokemon (user_id, dex, best_rank, max_level, xp) values ('00000000-0000-0000-0000-000000000002', 58, 'E', 20, 100000);
set role authenticated;
do $$
declare r jsonb;
begin
  r := complete_quest('str_10', 600);
  assert (r -> 'catch' ->> 'upgraded')::boolean, 'Fukano verbessert';
  assert (select max_level from user_pokemon where dex = 58) = 50, 'Höchstlevel jetzt 50 (Rang C)';
  assert (select level from my_pokemon where dex = 58) = 20 or (select level from my_pokemon where dex = 58) > 20, 'Level bleibt erhalten';
  perform set_team_slot('track_strength', 58);
  assert (select dex from user_team_slots where track_id = 'track_strength') = 58, 'Fukano (Feuer) in den Kraft-Slot';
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

-- Kombi-Rang = niedrigerer Rang der Basis-Bereiche, Trainings werden damit freigeschaltet
do $$
declare
  u uuid := '00000000-0000-0000-0000-000000000002';
  v_q quests;
begin
  select * into v_q from quests where id = 'cse_10';
  update player_track_progress set current_tier_code = 'C' where user_id = u and track_id = 'track_strength';
  update player_track_progress set current_tier_code = 'E' where user_id = u and track_id = 'track_endurance';
  assert _player_rank(u, 'track_strength') = 'C', 'Basis-Rang';
  assert _player_rank(u, 'combo_str_end') = 'E', 'Kombi: niedrigerer Rang';
  assert not _quest_unlocked(u, v_q), 'Kombi-Training ab D noch gesperrt';
  update player_track_progress set current_tier_code = 'D' where user_id = u and track_id = 'track_endurance';
  assert _player_rank(u, 'combo_str_end') = 'D', 'Kombi: Rang D';
  assert _quest_unlocked(u, v_q), 'Kombi-Training ab D offen';
  assert (select count(*) from quests q where q.recommended_track_ids[1] = 'track_strength' and q.min_tier_code = 'E') >= 5, 'fünf Kraft-Trainings zum Start';
end $$;
