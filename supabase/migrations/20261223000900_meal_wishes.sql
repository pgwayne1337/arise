-- Artikel löschen: Bestellungen bleiben mit Titel, Preis und kcal erhalten, nur der Verweis entfällt
alter table orders alter column item_id drop not null;
alter table orders drop constraint orders_item_id_fkey;
alter table orders add constraint orders_item_id_fkey foreign key (item_id) references shop_items (id) on delete set null;

-- Gerichtswünsche der Spielerin als freier Text, das Rezept legt der GM an
create table meal_wishes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references profiles (id) on delete cascade,
  text text not null check (length(trim(text)) between 1 and 300),
  status text not null default 'open' check (status in ('open', 'done')),
  created_at timestamptz not null default now()
);
create index on meal_wishes (user_id, created_at desc);
alter table meal_wishes enable row level security;
create policy own_read on meal_wishes for select to authenticated using (user_id = auth.uid() or is_admin());
create policy own_insert on meal_wishes for insert to authenticated with check (user_id = auth.uid() and status = 'open');
create policy own_delete on meal_wishes for delete to authenticated using ((user_id = auth.uid() and status = 'open') or is_admin());
create policy admin_update on meal_wishes for update to authenticated using (is_admin()) with check (is_admin());
grant select, insert, update, delete on meal_wishes to authenticated;
alter publication supabase_realtime add table meal_wishes;

-- Reset löscht auch die Wünsche
create or replace function admin_reset_player(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Keine Berechtigung'; end if;
  if (select role from profiles where id = p_user) <> 'player' then raise exception 'Nur Spielerinnen-Konten können zurückgesetzt werden'; end if;
  delete from calorie_logs where user_id = p_user;
  delete from calorie_days where user_id = p_user;
  delete from calorie_favorites where user_id = p_user;
  delete from health_metrics where user_id = p_user;
  delete from orders where user_id = p_user;
  delete from meal_wishes where user_id = p_user;
  delete from points_ledger where user_id = p_user;
  delete from inventory where user_id = p_user;
  delete from quest_feedback where user_id = p_user;
  delete from quest_logs where user_id = p_user;
  delete from player_missions where user_id = p_user;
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
