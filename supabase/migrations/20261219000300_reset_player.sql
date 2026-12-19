-- GM: Spielstand einer Spielerin vollständig zurücksetzen (Profil-Stammdaten wie Gewicht bleiben erhalten)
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
  delete from player_track_progress where user_id = p_user;
  delete from daily_status where user_id = p_user;
  delete from pause_days where user_id = p_user;
  delete from quests where assigned_to = p_user;
  update profiles set primary_track_id = null, active_theme_id = 'trainer_edition', dynamic_track_skin_enabled = true where id = p_user;
end $$;

revoke execute on function admin_reset_player(uuid) from public, anon;
grant execute on function admin_reset_player(uuid) to authenticated;
