-- Minimale Supabase-Nachbildung für lokale Tests mit reinem Postgres
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
create schema auth;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('test.uid', true), '')::uuid
$$;
create publication supabase_realtime;
grant usage on schema public, auth to authenticated;
-- Supabase vergibt Tabellenrechte standardmäßig an anon/authenticated; RLS schränkt ein
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;
