-- Bewegte Hintergründe (Schlüssel bg_base, bg_<track>) in theme_assets.
-- strength = Sichtbarkeit in Prozent. Obergrenze 20, weil darüber Texte direkt auf dem
-- Hintergrund im ungünstigsten Fall (schwarze/weiße Bildstelle) unter Kontrast 4,5:1 fallen.
alter table theme_assets add column strength smallint not null default 12
  check (strength between 5 and 20);
