-- Plan v3.0: Pokémon-Stammdaten (alle Pokémon aus Schwert/Schild).
-- Quelldaten (Namen, Typen, Werte, auto_*) kommen per Seed aus content/pokemon.json und werden bei jedem Deploy aktualisiert.
-- GM-Felder (rank_override, tracks_override, active, gm_notes) und Bilder werden vom Seed nie überschrieben.
create table pokemon_species (
  dex int primary key,
  slug text not null unique,
  name_de text not null,
  name_en text not null,
  genus_de text not null default '',
  flavor_de text not null default '',
  type1 text not null,
  type2 text,
  generation smallint not null,
  is_legendary boolean not null default false,
  is_mythical boolean not null default false,
  is_baby boolean not null default false,
  capture_rate smallint not null,
  bst smallint not null,
  stats jsonb not null default '{}',
  height_dm int,
  weight_hg int,
  color text,
  evolution_chain_id int,
  evolves_from int,
  evolves_into int[] not null default '{}',
  stage smallint not null default 0,
  region_dex text,
  starter_family boolean not null default false,
  auto_rank text not null check (auto_rank in ('E', 'D', 'C', 'B', 'A', 'S')),
  auto_tracks text[] not null default '{}',
  -- GM
  rank_override text check (rank_override in ('E', 'D', 'C', 'B', 'A', 'S')),
  tracks_override text[],
  active boolean not null default true,
  gm_notes text not null default '',
  -- Bilder (Import-Workflow bzw. eigener Upload)
  sprite_url text,
  sprite_shiny_url text,
  sprite_source text,
  custom_sprite_url text,
  custom_sprite_shiny_url text,
  updated_at timestamptz not null default now()
);

-- Wirksame Werte: GM-Vorgabe vor Automatik
create view pokemon_catalog with (security_invoker = true) as
select s.*,
  coalesce(s.rank_override, s.auto_rank) as rank,
  coalesce(s.tracks_override, s.auto_tracks) as tracks,
  coalesce(s.custom_sprite_url, s.sprite_url) as image_url,
  coalesce(s.custom_sprite_shiny_url, s.sprite_shiny_url) as image_shiny_url
from pokemon_species s;

alter table pokemon_species enable row level security;
create policy read_all on pokemon_species for select to authenticated using (true);
create policy admin_write on pokemon_species for all to authenticated using (is_admin()) with check (is_admin());
grant select, insert, update, delete on pokemon_species to authenticated;
grant select on pokemon_catalog to authenticated;
