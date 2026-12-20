-- Pokémon-Rufe (PokeAPI cries): aktueller Ruf und alter Ruf aus frühen Spielen (bis Generation 5)
alter table pokemon_species add column cry_url text, add column cry_legacy_url text;

drop view pokemon_catalog;
create view pokemon_catalog with (security_invoker = true) as
select s.*,
  coalesce(s.rank_override, s.auto_rank) as rank,
  coalesce(s.tracks_override, s.auto_tracks) as tracks,
  coalesce(s.custom_sprite_url, s.sprite_url) as image_url,
  coalesce(s.custom_sprite_shiny_url, s.sprite_shiny_url) as image_shiny_url
from pokemon_species s;
grant select on pokemon_catalog to authenticated;
