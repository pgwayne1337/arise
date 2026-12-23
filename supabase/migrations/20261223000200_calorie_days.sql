-- Kalorientage werden von der Spielerin als vollständig bestätigt (heute oder bis zu 2 Tage nachträglich).
-- Ersetzt die Untergrenze von 1200 kcal pro Tag in den Aufträgen.

create table calorie_days (
  user_id uuid not null references profiles (id) on delete cascade,
  date date not null,
  confirmed_at timestamptz not null default now(),
  primary key (user_id, date)
);
alter table calorie_days enable row level security;
create policy own_read on calorie_days for select to authenticated using (user_id = auth.uid() or is_admin());
grant select on calorie_days to authenticated;

alter table app_config rename column kcal_day_min to kcal_target_min;
comment on column app_config.kcal_target_min is 'Kalorien-Aufträge gibt es nur mit einem Kalorienziel über diesem Wert';

create or replace function confirm_calorie_day(p_date date, p_confirmed boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Nicht angemeldet'; end if;
  if p_date is null or p_date > local_today() or p_date < local_today() - 2 then
    raise exception 'Nur heute und die zwei Tage davor lassen sich ändern';
  end if;
  if not p_confirmed then
    delete from calorie_days where user_id = v_user and date = p_date;
    return;
  end if;
  if not exists (select 1 from calorie_logs where user_id = v_user and date = p_date) then
    raise exception 'Trage zuerst mindestens eine Mahlzeit ein';
  end if;
  insert into calorie_days (user_id, date) values (v_user, p_date) on conflict do nothing;
end $$;

-- Es zählen bestätigte Tage mit mindestens einem Eintrag, deren Summe das Ziel nicht überschreitet
create or replace function _mission_progress(p player_missions) returns int
language plpgsql stable security definer set search_path = public as $$
declare
  m missions;
  v_tz text := (select timezone from app_config where id = 1);
  v int;
begin
  select * into m from missions where id = p.mission_id;
  if m.category = 'kcal' then
    with good as (
      select l.date from calorie_logs l join calorie_days d on d.user_id = l.user_id and d.date = l.date
      where l.user_id = p.user_id and l.date between p.start_date and p.end_date
      group by l.date having sum(l.kcal) <= p.kcal_limit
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
  v_start date := local_today();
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
    if v_limit <= (select kcal_target_min from app_config where id = 1) then raise exception 'Das Kalorienziel ist zu niedrig für Aufträge'; end if;
    -- Der heutige Tag zählt nicht doppelt, wenn er schon in einem heute abgeholten Auftrag steckt
    if exists (select 1 from calorie_days where user_id = v_user and date = v_start)
       and exists (select 1 from player_missions where user_id = v_user and category = 'kcal' and state = 'done' and end_date >= v_start
                   and (closed_at at time zone (select timezone from app_config where id = 1))::date = v_start) then
      v_start := v_start + 1;
    end if;
  end if;
  insert into player_missions (user_id, mission_id, category, start_date, end_date, kcal_limit)
  values (v_user, m.id, m.category, v_start, v_start + m.window_days - 1, v_limit);
end $$;

-- Kalorien-Aufträge bleiben nach dem letzten Tag noch 2 Tage offen, damit sie nachtragen und bestätigen kann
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
    if v_n < m.target and p.end_date + (case when m.category = 'kcal' then 2 else 0 end) < local_today() then
      update player_missions set state = 'expired', closed_at = now() where id = p.id;
      continue;
    end if;
    v_out := v_out || jsonb_build_object('id', p.id, 'mission_id', p.mission_id, 'progress', v_n, 'done', v_n >= m.target,
      'end_date', p.end_date, 'days_left', greatest(p.end_date - local_today() + 1, 0), 'kcal_limit', p.kcal_limit);
  end loop;
  return v_out;
end $$;

revoke execute on function confirm_calorie_day(date, boolean) from public, anon;
grant execute on function confirm_calorie_day(date, boolean) to authenticated;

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
