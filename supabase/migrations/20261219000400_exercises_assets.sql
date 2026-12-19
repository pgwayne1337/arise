-- Übungsbibliothek, Theme-Bilder und Speicher für Uploads des GM

create table exercises (
  id text primary key,
  name text not null,
  steps text[] not null default '{}',
  mistake text not null default '',
  easier text,
  image_urls text[] not null default '{}',  -- aus dem Katalog (Seed)
  custom_image_url text,                    -- vom GM hochgeladen, hat Vorrang
  video_url text,                           -- vom GM hinterlegt
  updated_at timestamptz not null default now()
);

create table theme_assets (
  theme_id text not null,
  asset_key text not null,  -- z. B. track_strength, base, tier_E
  url text not null,
  updated_at timestamptz not null default now(),
  primary key (theme_id, asset_key)
);

alter table exercises enable row level security;
alter table theme_assets enable row level security;
create policy read_all on exercises for select to authenticated using (true);
create policy admin_write on exercises for all to authenticated using (is_admin()) with check (is_admin());
create policy read_all on theme_assets for select to authenticated using (true);
create policy admin_write on theme_assets for all to authenticated using (is_admin()) with check (is_admin());
grant select, insert, update, delete on exercises, theme_assets to authenticated;

-- Öffentlicher Bucket für Bilder (Lesen per öffentlicher URL), Schreiben nur GM
insert into storage.buckets (id, name, public) values ('assets', 'assets', true) on conflict (id) do nothing;
create policy assets_admin_insert on storage.objects for insert to authenticated with check (bucket_id = 'assets' and public.is_admin());
create policy assets_admin_update on storage.objects for update to authenticated using (bucket_id = 'assets' and public.is_admin());
create policy assets_admin_delete on storage.objects for delete to authenticated using (bucket_id = 'assets' and public.is_admin());
create policy assets_read on storage.objects for select to authenticated using (bucket_id = 'assets');
