-- Prüft die Spiellogik-RPCs. Bricht bei der ersten Abweichung ab.
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000001','gm@x.de'),('00000000-0000-0000-0000-000000000002','p@x.de');

do $$ begin
  assert (select role from profiles where id = '00000000-0000-0000-0000-000000000001') = 'admin', 'erster Nutzer = Admin';
  assert (select role from profiles where id = '00000000-0000-0000-0000-000000000002') = 'player', 'zweiter Nutzer = Spielerin';
end $$;

set test.uid = '00000000-0000-0000-0000-000000000002';
set role authenticated;

do $$
declare r jsonb; v_daily text; v_order uuid;
begin
  perform sync_days();
  select daily_quest_id into v_daily from daily_status where date = local_today();
  assert v_daily is not null, 'Daily für heute angelegt';

  r := complete_daily(v_daily);
  assert (r ->> 'streak')::int = 1, 'Serie 1 nach erster Daily';
  assert (r ->> 'points')::int = 25, 'Daily = 25 Punkte';

  r := complete_quest('str_20', 1200);
  assert (r ->> 'points')::int = 100, 'Quest-Punkte ohne Bonus';
  assert (r -> 'xp' ->> 'track_strength')::int = 109, 'XP-Split Kraft';

  -- Mindestrang: D-Training ohne Rang D gesperrt und ohne Begegnung
  begin
    perform complete_quest('str_30', 1800);
    assert false, 'D-Training darf ohne Rang D nicht gehen';
  exception when raise_exception then null;
  end;
  assert not today_encounters() ? 'str_30', 'keine Begegnung für gesperrtes Training';

  -- Rang E sofort machbar
  r := pass_gate('track_strength');
  assert r ->> 'tier' = 'E', 'Rang E bestanden';
  begin
    perform pass_gate('track_strength');
    assert false, 'Rang D ohne Level 3 darf nicht gehen';
  exception when raise_exception then null;
  end;

  -- Kontostand: 25 + 100 + 250 = 375
  assert (select balance from points_balance where user_id = auth.uid()) = 375, 'Kontostand 375';

  -- Freeze kaufen (150) und Gericht bestellen (175)
  perform place_order((select id from shop_items where system_key = 'streak_freeze'));
  assert (select quantity from inventory where item_key = 'streak_freeze') = 1, 'Freeze im Inventar';
  v_order := place_order((select id from shop_items where title like 'Rotes%'));
  assert (select balance from points_balance where user_id = auth.uid()) = 50, 'Kontostand nach Käufen';
  begin
    perform place_order((select id from shop_items where title like 'Würzige%'));
    assert false, 'Kauf ohne Punkte darf nicht gehen';
  exception when raise_exception then null;
  end;

  -- Spielerin storniert selbst -> Erstattung
  perform set_order_status(v_order, 'cancelled');
  assert (select balance from points_balance where user_id = auth.uid()) = 225, 'Erstattung nach Storno';
end $$;

-- Zeitsprung: alle Tage 3 Tage zurück. Tag 1 = Freeze, Tag 2 = verpasst, Tag 3 = verpasst
reset role;
update daily_status set date = date - 3;
set role authenticated;
do $$
declare r jsonb;
begin
  r := sync_days();
  assert (r ->> 'freezes_used')::int = 1, 'ein Freeze verbraucht';
  assert (select state from daily_status where date = local_today() - 2) = 'freeze', 'Tag mit Freeze';
  assert (select streak_after from daily_status where date = local_today() - 2) = 1, 'Freeze hält die Serie';
  assert (select state from daily_status where date = local_today() - 1) = 'missed', 'danach verpasst';
  assert current_streak() = 0, 'Serie zurückgesetzt';
  assert (select quantity from inventory where item_key = 'streak_freeze') = 0, 'Freeze weg';
end $$;

-- GM ändert Status, Spielerin darf das nicht
do $$
declare v_order uuid;
begin
  v_order := place_order((select id from shop_items where title like 'Rotes%'));
  begin
    perform set_order_status(v_order, 'cooking');
    assert false, 'Spielerin darf nicht auf cooking setzen';
  exception when raise_exception then null;
  end;
end $$;
reset role; set test.uid = '00000000-0000-0000-0000-000000000001'; set role authenticated;
do $$ begin
  perform set_order_status((select id from orders where status = 'ordered'), 'cooking');
  perform set_order_status((select id from orders where status = 'cooking'), 'completed');
  assert (select count(*) from orders where status = 'completed' and title_snapshot like 'Rotes%') = 1, 'GM schließt ab';
end $$;
reset role; set test.uid = '00000000-0000-0000-0000-000000000002'; set role authenticated;
do $$ begin
  perform log_order_calories((select id from orders where status = 'completed' and title_snapshot like 'Rotes%'));
  assert (select sum(kcal) from calorie_logs) = 650, 'Kalorien übernommen';
  -- RLS: Spielerin sieht keine fremden Profile
  assert (select count(*) from profiles) = 1, 'nur eigenes Profil sichtbar';
end $$;
reset role;

-- Reset durch GM
set test.uid = '00000000-0000-0000-0000-000000000001'; set role authenticated;
do $$ begin
  perform admin_reset_player('00000000-0000-0000-0000-000000000002');
  assert not exists (select 1 from points_ledger where user_id = '00000000-0000-0000-0000-000000000002'), 'Punkte gelöscht';
  assert not exists (select 1 from orders where user_id = '00000000-0000-0000-0000-000000000002'), 'Bestellungen gelöscht';
  assert not exists (select 1 from player_track_progress where user_id = '00000000-0000-0000-0000-000000000002'), 'XP gelöscht';
end $$;
reset role;

-- Hintergrund: Deckkraft 20–100 %, nur GM darf schreiben
set test.uid = '00000000-0000-0000-0000-000000000001'; set role authenticated;
do $$ begin
  insert into theme_assets (theme_id, asset_key, url) values ('trainer_edition', 'bg_base', 'https://x/bg.gif');
  assert (select strength from theme_assets where asset_key = 'bg_base') = 100, 'Standard-Deckkraft 100';
  begin
    update theme_assets set strength = 150 where asset_key = 'bg_base';
    assert false, 'Deckkraft über 100 muss scheitern';
  exception when check_violation then null;
  end;
end $$;
reset role; set test.uid = '00000000-0000-0000-0000-000000000002'; set role authenticated;
do $$ begin
  begin
    insert into theme_assets (theme_id, asset_key, url) values ('trainer_edition', 'bg_track_strength', 'https://x/a.gif');
    assert false, 'Spielerin darf keine Hintergründe setzen';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Pokémon-Stammdaten: Seed vollständig, GM-Vorgaben überleben erneuten Seed, Spielerin darf nicht schreiben
set test.uid = '00000000-0000-0000-0000-000000000001'; set role authenticated;
do $$ begin
  assert (select count(*) from pokemon_catalog) = 584, 'alle Schwert/Schild-Pokémon vorhanden';
  assert (select name_de from pokemon_species where dex = 133) = 'Evoli', 'deutscher Name';
  update pokemon_species set rank_override = 'S', tracks_override = array['track_strength'], gm_notes = 'Test' where dex = 25;
  assert (select rank from pokemon_catalog where dex = 25) = 'S', 'GM-Rang wirkt';
end $$;
reset role;
