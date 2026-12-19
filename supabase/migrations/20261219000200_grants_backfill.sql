-- Explizite Rechte für die Data API. Neuere Supabase-Projekte vergeben sie nicht mehr automatisch.
-- RLS bleibt auf allen Tabellen aktiv und schränkt den Zugriff ein.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;

grant execute on function sync_days(), current_streak(uuid), complete_daily(text), complete_quest(text, int),
  pass_gate(text), place_order(uuid, text), set_order_status(uuid, text), log_order_calories(uuid),
  admin_adjust_points(uuid, int, text), level_from_xp(int), streak_multiplier(int), local_today(),
  is_admin(), split_xp(int, jsonb), item_price(shop_items) to authenticated;

-- Fehlende Profile nachtragen (falls Konten angelegt wurden, ohne dass der Trigger griff).
-- Ältestes Konto wird Game Master, sofern es noch keinen gibt.
insert into profiles (id, role, display_name)
select u.id,
       case when not exists (select 1 from profiles where role = 'admin')
             and u.id = (select id from auth.users order by created_at limit 1)
            then 'admin' else 'player' end,
       split_part(u.email, '@', 1)
  from auth.users u
 where not exists (select 1 from profiles p where p.id = u.id)
 order by u.created_at;
