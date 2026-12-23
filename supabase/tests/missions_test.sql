-- Aufträge: Annahme, Kalorientage, Serie, Untergrenze, Ablauf, Belohnung
update profiles set daily_kcal_target = null where id = '00000000-0000-0000-0000-000000000002';
delete from calorie_logs where user_id = '00000000-0000-0000-0000-000000000002';
set test.uid = '00000000-0000-0000-0000-000000000002'; set role authenticated;
do $$ begin
  begin
    perform accept_mission('kcal_streak_3');
    assert false, 'ohne Kalorienziel kein Kalorien-Auftrag';
  exception when raise_exception then null;
  end;
end $$;
reset role;
update profiles set daily_kcal_target = 1600 where id = '00000000-0000-0000-0000-000000000002';
set role authenticated;
do $$
declare a jsonb;
begin
  perform accept_mission('kcal_streak_3');
  begin
    perform accept_mission('kcal_days_10');
    assert false, 'nur ein Kalorien-Auftrag gleichzeitig';
  exception when raise_exception then null;
  end;
  perform accept_mission('training_3');
  a := my_missions();
  assert jsonb_array_length(a) = 2, 'zwei laufende Aufträge';
  assert (a -> 0 ->> 'progress')::int = 0 and (a -> 0 ->> 'kcal_limit')::int = 1600, 'Start bei 0, Grenze übernommen';
  begin
    perform claim_mission((a -> 0 ->> 'id')::uuid);
    assert false, 'unfertig keine Belohnung';
  exception when raise_exception then null;
  end;
  -- ohne Eintrag keine Bestätigung, ohne Bestätigung kein Fortschritt
  begin
    perform confirm_calorie_day(local_today(), true);
    assert false, 'ohne Eintrag nicht bestätigbar';
  exception when raise_exception then null;
  end;
  insert into calorie_logs (user_id, date, label, kcal) values (auth.uid(), local_today(), 'x', 900);
  assert (my_missions() -> 0 ->> 'progress')::int = 0, 'unbestätigter Tag zählt nicht';
  perform confirm_calorie_day(local_today(), true);
  assert (my_missions() -> 0 ->> 'progress')::int = 1, 'bestätigter Tag zählt sofort, ohne Untergrenze';
  perform confirm_calorie_day(local_today(), false);
  assert (my_missions() -> 0 ->> 'progress')::int = 0, 'wieder geöffnet';
  begin
    perform confirm_calorie_day(local_today() - 3, true);
    assert false, 'höchstens 2 Tage nachträglich';
  exception when raise_exception then null;
  end;
  begin
    insert into calorie_days (user_id, date) values (auth.uid(), local_today() - 9);
    assert false, 'direktes Bestätigen verboten';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Angenommen vor 4 Tagen, Zeitraum gestern zu Ende: bleibt zum Nachtragen offen
update player_missions set start_date = local_today() - 4, end_date = local_today() - 1 where category = 'kcal';
insert into calorie_logs (user_id, date, label, kcal)
select '00000000-0000-0000-0000-000000000002', local_today() - d, 'x', k from (values (4, 1500), (3, 1500), (2, 700), (2, 800), (1, 1601)) as v(d, k);
insert into calorie_days (user_id, date) values ('00000000-0000-0000-0000-000000000002', local_today() - 4);
set role authenticated;
do $$
declare a jsonb;
begin
  perform confirm_calorie_day(local_today() - 2, true);
  perform confirm_calorie_day(local_today() - 1, true);
  assert (my_missions() -> 0 ->> 'progress')::int = 1, 'Lücke an Tag -3 bricht die Serie, Tag über dem Ziel zählt nicht';
end $$;
reset role;
insert into calorie_days (user_id, date) values ('00000000-0000-0000-0000-000000000002', local_today() - 3);
set role authenticated;
do $$
declare a jsonb := my_missions(); r jsonb; b int := (select balance from points_balance where user_id = auth.uid());
begin
  assert (a -> 0 ->> 'done')::boolean, 'drei Tage in Folge geschafft';
  r := claim_mission((a -> 0 ->> 'id')::uuid);
  assert (r ->> 'points')::int = 75, 'Münzen';
  assert (r -> 'xp' ->> 'track_weightloss')::int = 120, 'XP Abnehmen';
  assert (select balance from points_balance where user_id = auth.uid()) = b + 75, 'gebucht';
  assert (r -> 'fighter' ->> 'xp') is not null, 'Main bekommt XP';
  begin
    perform claim_mission((a -> 0 ->> 'id')::uuid);
    assert false, 'nicht doppelt abholen';
  exception when raise_exception then null;
  end;
  -- Heute abgeholt und heute schon bestätigt: neuer Auftrag startet morgen, wenn der alte heute noch lief
  perform confirm_calorie_day(local_today(), true);
  perform accept_mission('kcal_streak_5');
  assert (my_missions() -> 0 ->> 'progress')::int = 1, 'alter Auftrag endete gestern, heute zählt neu';
  perform abandon_mission((my_missions() -> 0 ->> 'id')::uuid);
  -- Trainings zählen ab Annahme
  perform complete_quest('str_05', 300);
  assert (my_missions() -> 0 ->> 'progress')::int = 1, 'Training zählt';
  -- Fremdschreiben gesperrt
  begin
    insert into player_missions (user_id, mission_id, category, start_date, end_date) values (auth.uid(), 'training_90', 'kcal', local_today(), local_today());
    assert false, 'direktes Eintragen verboten';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
update player_missions set end_date = local_today() where state = 'done';
set role authenticated;
do $$ begin
  perform accept_mission('kcal_streak_5');
  assert (my_missions() -> 0 ->> 'progress')::int = 0, 'heutiger Tag zählt nicht doppelt';
end $$;
reset role;
-- Ablauf ohne Erfolg
update player_missions set start_date = start_date - 30, end_date = end_date - 30, accepted_at = accepted_at - interval '30 days' where state = 'active';
set role authenticated;
do $$ begin
  assert jsonb_array_length(my_missions()) = 0, 'abgelaufener Auftrag weg';
  perform accept_mission('training_90');
  perform abandon_mission((my_missions() -> 0 ->> 'id')::uuid);
  assert jsonb_array_length(my_missions()) = 0, 'aufgegeben';
end $$;
reset role;
-- Videotraining
do $$ begin
  assert (select count(*) from quests where video_id is not null) >= 3, 'Videotrainings vorhanden';
  begin
    update quests set video_id = 'kaputt' where id = 'vid_yoga_15';
    assert false, 'ungültige Video-ID muss scheitern';
  exception when check_violation then null;
  end;
end $$;
do $$ begin
  assert (select count(*) from quests where video_id is not null and not active) = 7, 'zu prüfende Videos sind ausgeschaltet';
end $$;
-- GM darf ein- und ausschalten, Spielerin nicht
set test.uid = '00000000-0000-0000-0000-000000000002'; set role authenticated;
update quests set active = false where id = 'vid_core_10';
reset role;
do $$ begin assert (select active from quests where id = 'vid_core_10'), 'Spielerin kann nicht ausschalten'; end $$;
set test.uid = '00000000-0000-0000-0000-000000000001'; set role authenticated;
update quests set active = false where id = 'vid_core_10';
reset role;
do $$ begin assert not (select active from quests where id = 'vid_core_10'), 'GM schaltet aus'; end $$;
