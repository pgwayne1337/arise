-- Arise: Grundschema (MVP). Spiellogik mit Punkten/Streak läuft in RPC-Funktionen,
-- damit Kontostand und Serie konsistent bleiben.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- Konfiguration
create table app_config (
  id int primary key default 1 check (id = 1),
  timezone text not null default 'Europe/Berlin',
  kcal_factor numeric not null default 0.20,
  time_factor numeric not null default 1.50,
  price_rounding_step int not null default 5,
  xp_exponent numeric not null default 1.4,
  streak_tiers_json jsonb not null default
    '[{"minDays":0,"multiplier":1.0},{"minDays":3,"multiplier":1.1},{"minDays":7,"multiplier":1.25},{"minDays":14,"multiplier":1.5},{"minDays":30,"multiplier":1.75}]',
  multiplier_cap numeric not null default 2.5,
  combo_unlock_level int not null default 5,
  daily_points int not null default 25,
  daily_xp int not null default 40,
  comeback_xp int not null default 30,
  max_active_quests int not null default 3,
  watch_active_kcal_factor numeric not null default 0.5,
  bmr_activity_factor numeric not null default 1.15,
  auto_freeze_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into app_config (id) values (1);

-- ---------------------------------------------------------------- Profile & Rollen
create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'player' check (role in ('player', 'admin')),
  display_name text not null default '',
  primary_track_id text,
  active_theme_id text not null default 'trainer_edition',
  dynamic_track_skin_enabled boolean not null default true,
  active_skin_override_id text,
  height_cm numeric,
  birth_date date,
  sex text check (sex in ('female', 'male')),
  start_weight_kg numeric,
  target_weight_kg numeric,
  daily_kcal_target int,
  created_at timestamptz not null default now()
);

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin')
$$;

-- Profil automatisch bei Registrierung anlegen. Erster Nutzer wird Admin (Game Master).
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, role, display_name)
  values (
    new.id,
    case when exists (select 1 from profiles where role = 'admin') then 'player' else 'admin' end,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1))
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- ---------------------------------------------------------------- Tracks & Ränge
create table tracks (
  id text primary key,
  category text not null check (category in ('base', 'combo')),
  is_hidden boolean not null default false,
  sort_order int not null default 0,
  unlock_requires text[] not null default '{}' -- Basis-Tracks, die combo_unlock_level brauchen
);

create table track_tiers (
  id uuid primary key default gen_random_uuid(),
  track_id text not null references tracks (id) on delete cascade,
  tier_code text not null check (tier_code in ('E', 'D', 'C', 'B', 'A', 'S')),
  rank_order int not null,
  min_level int not null default 1,
  gate_title text not null default '',
  gate_description text not null default '',
  metric_type text not null default 'manual' check (metric_type in ('manual', 'weight_avg_7d')),
  reward_points int not null default 0,
  unique (track_id, tier_code)
);

create table player_track_progress (
  user_id uuid not null references profiles (id) on delete cascade,
  track_id text not null references tracks (id),
  xp int not null default 0,
  current_tier_code text not null default '', -- '' = noch kein Rang, E ist die erste Prüfung
  unlocked_at timestamptz,
  primary key (user_id, track_id)
);

create table gate_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  track_id text not null references tracks (id),
  tier_code text not null,
  passed_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- Quests
create table quests (
  id text primary key,
  title text not null,
  description text not null default '',
  quest_type text not null default 'standard' check (quest_type in ('standard', 'bounty', 'coop', 'comeback')),
  est_duration_min int not null,
  segments_json jsonb not null default '[]', -- Timer-Ablauf: [{label, seconds, kind}]
  track_xp_splits_json jsonb not null default '{}',
  total_xp int not null,
  base_points int not null,
  bonus_multiplier numeric not null default 1.0,
  min_tier_code text not null default 'E',
  max_tier_code text not null default 'S',
  progression_family_id text,
  intensity_level int not null default 1,
  weekly_category text check (weekly_category in ('strength', 'zone2', 'hiit_hybrid', 'mobility')),
  intensity_tier text check (intensity_tier in ('low', 'moderate', 'high')),
  movement_patterns text[] not null default '{}',
  recommended_track_ids text[] not null default '{}',
  required_equipment_ids text[] not null default '{}',
  default_expiry_hours int,
  is_custom boolean not null default false,
  assigned_to uuid references profiles (id) on delete cascade, -- Ad-hoc-Quest nur für diese Person
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table quest_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  quest_id text not null references quests (id),
  completed_at timestamptz not null default now(),
  duration_sec int,
  xp_awarded_json jsonb not null default '{}',
  points_awarded int not null default 0,
  applied_multiplier numeric not null default 1.0
);

-- ---------------------------------------------------------------- Dailies & Streak
create table daily_quests (
  id text primary key,
  kind text not null check (kind in ('exercise', 'goal')),
  title text not null,
  fallback text,
  check_source text not null default 'manual' check (check_source in ('manual', 'steps', 'calorie_log', 'deficit', 'active_minutes')),
  target_value int,
  track_xp_splits_json jsonb not null default '{}',
  active boolean not null default true
);

create table daily_status (
  user_id uuid not null references profiles (id) on delete cascade,
  date date not null,
  daily_quest_id text references daily_quests (id),
  state text not null default 'open' check (state in ('open', 'done', 'freeze', 'paused', 'missed')),
  streak_after int not null default 0,
  completed_at timestamptz,
  primary key (user_id, date)
);

create table pause_days (
  user_id uuid not null references profiles (id) on delete cascade,
  date date not null,
  reason text not null default 'pause',
  primary key (user_id, date)
);

-- ---------------------------------------------------------------- Punkte, Shop, Inventar
create table points_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  delta int not null,
  reason text not null,
  ref_id text,
  created_at timestamptz not null default now()
);

create table shop_items (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('meal', 'reward', 'system_item', 'equipment')),
  title text not null,
  description text not null default '',
  image_url text,
  calories int,
  prep_time_min int,
  ingredients text,
  manual_price int,
  system_key text, -- z. B. 'streak_freeze'
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  item_id uuid not null references shop_items (id),
  points_paid int not null,
  status text not null default 'ordered' check (status in ('ordered', 'planned', 'cooking', 'completed', 'cancelled')),
  kcal_snapshot int,
  title_snapshot text not null,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table inventory (
  user_id uuid not null references profiles (id) on delete cascade,
  item_key text not null,
  quantity int not null default 0 check (quantity >= 0),
  primary key (user_id, item_key)
);

-- ---------------------------------------------------------------- Kalorien & Körper
create table calorie_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  date date not null,
  label text not null,
  kcal int not null check (kcal >= 0),
  source text not null default 'manual' check (source in ('manual', 'favorite', 'order')),
  order_id uuid references orders (id) on delete set null,
  created_at timestamptz not null default now()
);

create table calorie_favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  label text not null,
  kcal int not null check (kcal >= 0)
);

create table health_metrics (
  user_id uuid not null references profiles (id) on delete cascade,
  date date not null,
  weight_kg numeric,
  body_fat_pct numeric,
  steps int,
  active_kcal int,
  source text not null default 'manual',
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

-- ---------------------------------------------------------------- Sichten
create view points_balance with (security_invoker = true) as
  select user_id, coalesce(sum(delta), 0)::int as balance from points_ledger group by user_id;

-- ---------------------------------------------------------------- RLS
alter table app_config enable row level security;
alter table profiles enable row level security;
alter table tracks enable row level security;
alter table track_tiers enable row level security;
alter table player_track_progress enable row level security;
alter table gate_attempts enable row level security;
alter table quests enable row level security;
alter table quest_logs enable row level security;
alter table daily_quests enable row level security;
alter table daily_status enable row level security;
alter table pause_days enable row level security;
alter table points_ledger enable row level security;
alter table shop_items enable row level security;
alter table orders enable row level security;
alter table inventory enable row level security;
alter table calorie_logs enable row level security;
alter table calorie_favorites enable row level security;
alter table health_metrics enable row level security;

-- Stammdaten: alle Angemeldeten lesen, Admin schreibt
create policy read_all on app_config for select to authenticated using (true);
create policy admin_write on app_config for all to authenticated using (is_admin()) with check (is_admin());
create policy read_all on tracks for select to authenticated using (true);
create policy admin_write on tracks for all to authenticated using (is_admin()) with check (is_admin());
create policy read_all on track_tiers for select to authenticated using (true);
create policy admin_write on track_tiers for all to authenticated using (is_admin()) with check (is_admin());
create policy read_all on daily_quests for select to authenticated using (true);
create policy admin_write on daily_quests for all to authenticated using (is_admin()) with check (is_admin());
create policy read_all on shop_items for select to authenticated using (true);
create policy admin_write on shop_items for all to authenticated using (is_admin()) with check (is_admin());
create policy read_visible on quests for select to authenticated
  using (assigned_to is null or assigned_to = auth.uid() or is_admin());
create policy admin_write on quests for all to authenticated using (is_admin()) with check (is_admin());

-- Profile: eigenes lesen/ändern, Admin alles. Rolle darf nur Admin ändern (Trigger unten).
create policy own_or_admin_read on profiles for select to authenticated using (id = auth.uid() or is_admin());
create policy own_or_admin_update on profiles for update to authenticated
  using (id = auth.uid() or is_admin()) with check (id = auth.uid() or is_admin());

create or replace function protect_role() returns trigger language plpgsql as $$
begin
  if new.role is distinct from old.role and not is_admin() then
    raise exception 'Nur der Game Master darf Rollen ändern';
  end if;
  return new;
end $$;
create trigger profiles_protect_role before update on profiles for each row execute function protect_role();

-- Spielerdaten: eigene lesen, Admin alles lesen. Schreiben nur über RPC (security definer),
-- Ausnahmen: Kalorien, Favoriten, Körperwerte darf die Spielerin direkt pflegen.
create policy own_read on player_track_progress for select to authenticated using (user_id = auth.uid() or is_admin());
create policy own_read on gate_attempts for select to authenticated using (user_id = auth.uid() or is_admin());
create policy own_read on quest_logs for select to authenticated using (user_id = auth.uid() or is_admin());
create policy own_read on daily_status for select to authenticated using (user_id = auth.uid() or is_admin());
create policy own_read on pause_days for select to authenticated using (user_id = auth.uid() or is_admin());
create policy admin_write on pause_days for all to authenticated using (is_admin()) with check (is_admin());
create policy own_read on points_ledger for select to authenticated using (user_id = auth.uid() or is_admin());
create policy own_read on orders for select to authenticated using (user_id = auth.uid() or is_admin());
create policy own_read on inventory for select to authenticated using (user_id = auth.uid() or is_admin());

create policy own_all on calorie_logs for all to authenticated
  using (user_id = auth.uid() or is_admin()) with check (user_id = auth.uid() or is_admin());
create policy own_all on calorie_favorites for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_all on health_metrics for all to authenticated
  using (user_id = auth.uid() or is_admin()) with check (user_id = auth.uid() or is_admin());

-- Live-Updates für Bestellungen (GM sieht neue Bestellungen ohne Neuladen)
alter publication supabase_realtime add table orders;
