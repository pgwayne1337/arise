-- Hintergründe mit voller Deckkraft: Lesbarkeit kommt jetzt über Boxen und Textrand.
-- Deckkraft 20–100 %, Standard 100.
alter table theme_assets drop constraint if exists theme_assets_strength_check;
alter table theme_assets alter column strength set default 100;
update theme_assets set strength = 100; -- gilt nur für Hintergründe, Bilder hatten Standard 12
alter table theme_assets add constraint theme_assets_strength_check check (strength between 20 and 100);
