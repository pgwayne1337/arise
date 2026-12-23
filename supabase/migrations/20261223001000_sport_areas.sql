-- Neuordnung der Sportbereiche: 8 Startbereiche und 10 Kombis, ein Bereich je Element. Bereiche, Trainings und Prüfungen kommen aus dem Seed.
-- Der Weg zurück steht in supabase/rollback/sport_areas.sql.

-- Kombis können ein eigenes Freischalt-Level haben (sonst app_config.combo_unlock_level)
alter table tracks add column unlock_level int;
update app_config set combo_unlock_level = 3 where id = 1;

create or replace function _apply_xp(p_user uuid, p_xp jsonb) returns text[]
language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_unlocked text[] := '{}';
  v_combo_level int := (select combo_unlock_level from app_config where id = 1);
begin
  for r in select key, value::int as xp from jsonb_each_text(p_xp) loop
    insert into player_track_progress (user_id, track_id, xp, unlocked_at)
    values (p_user, r.key, r.xp, now())
    on conflict (user_id, track_id) do update set xp = player_track_progress.xp + excluded.xp;
  end loop;

  for r in
    select t.id from tracks t
     where t.category = 'combo'
       and not exists (select 1 from player_track_progress p where p.user_id = p_user and p.track_id = t.id and p.unlocked_at is not null)
       and (select count(*) from player_track_progress p
             where p.user_id = p_user and p.track_id = any (t.unlock_requires)
               and level_from_xp(p.xp) >= coalesce(t.unlock_level, v_combo_level)) = cardinality(t.unlock_requires)
  loop
    insert into player_track_progress (user_id, track_id, xp, unlocked_at)
    values (p_user, r.id, 0, now())
    on conflict (user_id, track_id) do update set unlocked_at = now();
    v_unlocked := v_unlocked || r.id;
  end loop;
  return v_unlocked;
end $$;

-- Trainings eines Kombi-Bereichs sind erst nach dessen Freischaltung spielbar
create or replace function _quest_unlocked(p_user uuid, p_quest quests) returns boolean language sql stable as $$
  select p_quest.is_custom or (
    rank_index(_player_rank(p_user, p_quest.recommended_track_ids[1])) >= rank_index(p_quest.min_tier_code)
    and not exists (select 1 from tracks t where t.id = p_quest.recommended_track_ids[1] and t.category = 'combo'
      and not exists (select 1 from player_track_progress p where p.user_id = p_user and p.track_id = t.id and p.unlocked_at is not null)))
$$;

-- Die Elemente wechseln den Bereich: Bilder, Hintergründe und Rufe im Trainer-Theme ziehen mit um (Flamara gehört jetzt zum Fatburner usw.)
create temp table area_map (old_id text, new_id text);
insert into area_map values
    ('track_strength', 'track_weightloss'),
    ('track_endurance', 'track_speed'),
    ('track_weightloss', 'track_yoga'),
    ('combo_str_end', 'track_strength'),
    ('combo_str_wt', 'track_outdoor'),
    ('combo_end_wt', 'track_core');
create temp table moved_assets as
  select a.*, p.prefix || m.new_id as new_key
    from theme_assets a cross join (values (''), ('bg_'), ('cry_')) as p(prefix) join area_map m on a.asset_key = p.prefix || m.old_id
   where a.theme_id = 'trainer_edition';
delete from theme_assets a using moved_assets m where a.theme_id = m.theme_id and a.asset_key = m.asset_key;
update moved_assets set asset_key = new_key;
alter table moved_assets drop column new_key;
insert into theme_assets select * from moved_assets;

-- Vom GM festgelegte Fangbereiche wandern mit dem Element mit
update pokemon_species s set tracks_override = (
    select coalesce(array_agg(coalesce(m.new_id, x.id) order by x.ord), '{}') from unnest(s.tracks_override) with ordinality as x(id, ord) left join area_map m on m.old_id = x.id)
 where s.tracks_override is not null;
drop table area_map, moved_assets;

-- Team neu besetzen: Startpartner legt _ensure_team beim nächsten Öffnen an, gefangene Pokémon bleiben
delete from user_team_slots;
delete from daily_encounters where date >= local_today();

-- "Ausdauer + Abnehmen" gibt es nicht mehr
update profiles set primary_track_id = null where primary_track_id = 'combo_end_wt';
delete from player_track_progress where track_id = 'combo_end_wt';
delete from gate_attempts where track_id = 'combo_end_wt';
delete from tracks where id = 'combo_end_wt';
