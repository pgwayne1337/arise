-- Bewertung nach dem Training: "zu schwer" schiebt es einen Rang höher und zurück in die Freigabe, Daumen runter lehnt es ab.
create table quest_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  quest_id text not null references quests (id) on delete cascade,
  rating text not null check (rating in ('too_hard', 'disliked')),
  from_rank text not null,
  created_at timestamptz not null default now()
);
create index on quest_feedback (quest_id, created_at desc);
alter table quest_feedback enable row level security;
create policy own_read on quest_feedback for select to authenticated using (user_id = auth.uid() or is_admin());
grant select on quest_feedback to authenticated;

-- Hochgestufter Rang, der Katalog-Seed überschreibt ihn nicht
alter table quests add column rank_override text check (rank_override in ('E', 'D', 'C', 'B', 'A', 'S'));

create or replace function rate_quest(p_quest_id text, p_rating text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_q quests;
  v_next text;
begin
  if v_user is null then raise exception 'Nicht angemeldet'; end if;
  if p_rating is null or p_rating not in ('too_hard', 'disliked') then raise exception 'Unbekannte Bewertung'; end if;
  select * into v_q from quests where id = p_quest_id and active and not is_custom and (assigned_to is null or assigned_to = v_user) for update;
  if not found or not _quest_unlocked(v_user, v_q) then raise exception 'Training nicht verfügbar'; end if;

  insert into quest_feedback (user_id, quest_id, rating, from_rank) values (v_user, p_quest_id, p_rating, v_q.min_tier_code);
  if p_rating = 'too_hard' then
    -- Rang S ist das Ende, dort bleibt nur die erneute Freigabe
    v_next := substr('EDCBAS', least(rank_index(v_q.min_tier_code) + 1, 6), 1);
    update quests set min_tier_code = v_next, rank_override = v_next, approval = 'open' where id = p_quest_id;
  else
    update quests set approval = 'rejected' where id = p_quest_id;
  end if;
end $$;
revoke execute on function rate_quest(text, text) from public, anon;
grant execute on function rate_quest(text, text) to authenticated;

-- Reset löscht auch die Bewertungen. Rang und Freigabe der Trainings bleiben, die verwaltet der GM.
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
