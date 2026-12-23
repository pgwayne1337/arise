-- Gerichtswünsche und Löschen von Gerichten
set test.uid = '00000000-0000-0000-0000-000000000002'; set role authenticated;
do $$ begin
  insert into meal_wishes (text) values ('Etwas mit Kürbis'), ('Lasagne');
  begin
    insert into meal_wishes (text) values ('   ');
    assert false, 'leerer Wunsch';
  exception when check_violation then null;
  end;
  begin
    insert into meal_wishes (user_id, text) values ('00000000-0000-0000-0000-000000000001', 'fremd');
    assert false, 'kein Wunsch für andere';
  exception when insufficient_privilege then null;
  end;
  update meal_wishes set status = 'done';
  assert (select count(*) from meal_wishes where status = 'open') = 2, 'Spielerin ändert den Status nicht';
  delete from meal_wishes where text = 'Lasagne';
  assert (select count(*) from meal_wishes) = 1, 'eigenen offenen Wunsch löschen';
  delete from shop_items where title like 'Poke-Bowl%';
  assert (select count(*) from shop_items where title like 'Poke-Bowl%') = 1, 'Spielerin löscht keine Gerichte';
end $$;
reset role;
insert into points_ledger (user_id, delta, reason) values ('00000000-0000-0000-0000-000000000002', 1000, 'test');
set role authenticated;
select place_order((select id from shop_items where title like 'Poke-Bowl%'));
reset role;
set test.uid = '00000000-0000-0000-0000-000000000001'; set role authenticated;
do $$ declare v_order uuid; begin
  update meal_wishes set status = 'done';
  assert (select status from meal_wishes) = 'done', 'GM hakt Wunsch ab';
  select id into v_order from orders where title_snapshot like 'Poke-Bowl%' and status = 'ordered';
  delete from shop_items where title like 'Poke-Bowl%';
  assert not exists (select 1 from shop_items where title like 'Poke-Bowl%'), 'Gericht gelöscht';
  assert (select item_id is null and kcal_snapshot = 730 from orders where id = v_order), 'Bestellung bleibt';
  perform set_order_status(v_order, 'planned');
  perform set_order_status(v_order, 'cancelled');
  assert (select count(*) from points_ledger where ref_id = v_order::text and reason = 'refund') = 1, 'Erstattung klappt weiter';
  perform admin_reset_player('00000000-0000-0000-0000-000000000002');
  assert (select count(*) from meal_wishes) = 0, 'Reset löscht Wünsche';
end $$;
reset role;
