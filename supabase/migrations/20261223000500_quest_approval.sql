-- Trainings gibt der GM einzeln frei: offen -> freigegeben oder abgelehnt. Spielbar (active) ist nur, was freigegeben ist.
alter table quests
  add column approval text not null default 'open' check (approval in ('open', 'approved', 'rejected')),
  -- Inhalt nach Titel unklar, der GM soll genauer hinsehen
  add column needs_check boolean not null default false;

create or replace function _quest_approval() returns trigger language plpgsql set search_path = public as $$
begin
  -- Eigene Aufgaben des GM sind ohne Freigabe aktiv und werden nach dem Abschluss abgeschaltet
  if not new.is_custom then new.active := new.approval = 'approved'; end if;
  return new;
end $$;
create trigger quest_approval before insert or update on quests for each row execute function _quest_approval();

update quests set active = false where not is_custom;
