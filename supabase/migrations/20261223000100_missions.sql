-- Aufträge: annehmen, in X Tagen erfüllen, Belohnung abholen.
-- Je Kategorie (Kalorien, Training) läuft höchstens einer gleichzeitig, damit dieselben Tage nicht doppelt zählen.

alter table app_config add column kcal_day_min int not null default 1200;
comment on column app_config.kcal_day_min is 'Kalorien-Aufträge: Tage mit weniger eingetragenen kcal zählen nicht (Tagebuch unvollständig oder zu wenig gegessen)';

create table missions (
  id text primary key,
  category text not null check (category in ('kcal', 'training')),
  -- kcal_streak: Tage in Folge im Kalorienziel · kcal_days: Tage im Kalorienziel · training_count / training_minutes: Trainings im Zeitraum
  kind text not null check (kind in ('kcal_streak', 'kcal_days', 'training_count', 'training_minutes')),
  title text not null,
  description text not null default '',
  target int not null check (target > 0),
  window_days int not null check (window_days > 0),
  base_points int not null,
  total_xp int not null,
  track_xp_splits_json jsonb not null,
  sort_order int not null default 0,
  active boolean not null default true
);

create table player_missions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  mission_id text not null references missions (id),
  category text not null,
  accepted_at timestamptz not null default now(),
  start_date date not null,
  end_date date not null,
  kcal_limit int,
  state text not null default 'active' check (state in ('active', 'done', 'expired', 'abandoned')),
  closed_at timestamptz
);
create unique index player_missions_one_active on player_missions (user_id, category) where state = 'active';

alter table missions enable row level security;
alter table player_missions enable row level security;
create policy read_all on missions for select to authenticated using (true);
create policy admin_write on missions for all to authenticated using (is_admin()) with check (is_admin());
create policy own_read on player_missions for select to authenticated using (user_id = auth.uid() or is_admin());
grant select, insert, update, delete on missions to authenticated;
grant select on player_missions to authenticated;

-- Fortschritt eines angenommenen Auftrags. Kalorientage zählen erst, wenn der Tag vorbei ist.
create or replace function _mission_progress(p player_missions) returns int
language plpgsql stable security definer set search_path = public as $$
declare
  m missions;
  v_min int := (select kcal_day_min from app_config where id = 1);
  v_tz text := (select timezone from app_config where id = 1);
  v int;
begin
  select * into m from missions where id = p.mission_id;
  if m.category = 'kcal' then
    with good as (
      select date from calorie_logs
      where user_id = p.user_id and date between p.start_date and least(p.end_date, local_today() - 1)
      group by date having sum(kcal) between v_min and p.kcal_limit
    ), runs as (
      select count(*) as n from (select date - (row_number() over (order by date))::int as grp from good) g group by grp
    )
    select case when m.kind = 'kcal_streak' then (select max(n) from runs) else (select count(*) from good) end into v;
  else
    select case when m.kind = 'training_count' then count(*) else sum(q.est_duration_min) end into v
    from quest_logs l join quests q on q.id = l.quest_id
    where l.user_id = p.user_id and l.completed_at >= p.accepted_at and (l.completed_at at time zone v_tz)::date <= p.end_date;
  end if;
  return least(coalesce(v, 0), m.target);
end $$;

create or replace function accept_mission(p_mission_id text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  m missions;
  v_limit int;
begin
  if v_user is null then raise exception 'Nicht angemeldet'; end if;
  select * into m from missions where id = p_mission_id and active;
  if not found then raise exception 'Auftrag nicht verfügbar'; end if;
  perform my_missions();  -- abgelaufene schließen
  if exists (select 1 from player_missions where user_id = v_user and category = m.category and state = 'active') then
    raise exception 'Es läuft schon ein Auftrag dieser Art';
  end if;
  if m.category = 'kcal' then
    select daily_kcal_target into v_limit from profiles where id = v_user;
    if v_limit is null then raise exception 'Es ist noch kein Kalorienziel eingetragen'; end if;
    if v_limit <= (select kcal_day_min from app_config where id = 1) then raise exception 'Das Kalorienziel ist zu niedrig für Aufträge'; end if;
  end if;
  insert into player_missions (user_id, mission_id, category, start_date, end_date, kcal_limit)
  values (v_user, m.id, m.category, local_today(), local_today() + m.window_days - 1, v_limit);
end $$;

-- Laufende Aufträge mit Fortschritt. Schließt abgelaufene (nicht erfüllte) Aufträge ohne Strafe.
create or replace function my_missions() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  p player_missions;
  m missions;
  v_n int;
  v_out jsonb := '[]';
begin
  if v_user is null then raise exception 'Nicht angemeldet'; end if;
  for p in select * from player_missions where user_id = v_user and state = 'active' order by category for update loop
    select * into m from missions where id = p.mission_id;
    v_n := _mission_progress(p);
    if v_n < m.target and p.end_date < local_today() then
      update player_missions set state = 'expired', closed_at = now() where id = p.id;
      continue;
    end if;
    v_out := v_out || jsonb_build_object('id', p.id, 'mission_id', p.mission_id, 'progress', v_n, 'done', v_n >= m.target,
      'end_date', p.end_date, 'days_left', greatest(p.end_date - local_today() + 1, 0), 'kcal_limit', p.kcal_limit);
  end loop;
  return v_out;
end $$;

create or replace function claim_mission(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  p player_missions;
  m missions;
  v_xp jsonb;
  v_unlocked text[];
  v_main int;
  v_fight jsonb;
begin
  select * into p from player_missions where id = p_id and user_id = v_user and state = 'active' for update;
  if not found then raise exception 'Auftrag nicht gefunden'; end if;
  select * into m from missions where id = p.mission_id;
  if _mission_progress(p) < m.target then raise exception 'Auftrag noch nicht erfüllt'; end if;

  update player_missions set state = 'done', closed_at = now() where id = p.id;
  insert into points_ledger (user_id, delta, reason, ref_id) values (v_user, m.base_points, 'mission', p.id::text);
  v_xp := split_xp(m.total_xp, m.track_xp_splits_json);
  v_unlocked := _apply_xp(v_user, v_xp);

  -- Wie bei Dailies: XP für das Main-Pokémon, kein Fang
  perform _ensure_team(v_user);
  select s.dex into v_main from user_team_slots s join profiles pr on pr.id = s.user_id
   where s.user_id = v_user and s.track_id = pr.primary_track_id;
  if v_main is not null then v_fight := _give_pokemon_xp(v_user, v_main, m.total_xp); end if;
  return jsonb_build_object('points', m.base_points, 'xp', v_xp, 'unlocked', v_unlocked, 'fighter', v_fight);
end $$;

create or replace function abandon_mission(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update player_missions set state = 'abandoned', closed_at = now() where id = p_id and user_id = auth.uid() and state = 'active'
$$;

revoke execute on function _mission_progress(player_missions) from public, anon, authenticated;
revoke execute on function accept_mission(text), my_missions(), claim_mission(uuid), abandon_mission(uuid) from public, anon;
grant execute on function accept_mission(text), my_missions(), claim_mission(uuid), abandon_mission(uuid) to authenticated;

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
