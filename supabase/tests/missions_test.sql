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
  -- heute eingetragen: zählt erst morgen
  insert into calorie_logs (user_id, date, label, kcal) values (auth.uid(), local_today(), 'x', 1500);
  assert (my_missions() -> 0 ->> 'progress')::int = 0, 'heutiger Tag zählt noch nicht';
end $$;
reset role;

-- Zeitsprung: angenommen vor 5 Tagen. Tage -5..-1: 1500, 800 (zu wenig), 1500, 700+800, 1600
update player_missions set start_date = start_date - 5, end_date = end_date - 5 where category = 'kcal';
insert into calorie_logs (user_id, date, label, kcal)
select '00000000-0000-0000-0000-000000000002', local_today() - d, 'x', k
from (values (5, 1500), (4, 800), (3, 1500), (2, 700), (2, 800)) as v(d, k);
set role authenticated;
do $$
begin
  assert (my_missions() -> 0 ->> 'progress')::int = 2, 'Serie bricht bei 800 kcal ab, zwei Einträge pro Tag werden addiert';
  insert into calorie_logs (user_id, date, label, kcal) values (auth.uid(), local_today() - 1, 'x', 1601);
  assert (my_missions() -> 0 ->> 'progress')::int = 2, 'Tag über dem Ziel zählt nicht';
  update calorie_logs set kcal = 1600 where date = local_today() - 1;
end $$;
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
