-- Läuft zuerst: legt GM und Spielerin für alle Tests an
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000001','gm@x.de'),('00000000-0000-0000-0000-000000000002','p@x.de');

do $$ begin
  assert (select role from profiles where id = '00000000-0000-0000-0000-000000000001') = 'admin', 'erster Nutzer = Admin';
  assert (select role from profiles where id = '00000000-0000-0000-0000-000000000002') = 'player', 'zweiter Nutzer = Spielerin';
end $$;

-- Freigabe: neue Trainings sind offen, nur der GM gibt frei
do $$ begin
  assert (select count(*) from quests where not is_custom and (active or approval <> 'open')) = 0, 'Katalog startet offen';
end $$;
set test.uid = '00000000-0000-0000-0000-000000000002'; set role authenticated;
update quests set approval = 'approved' where id = 'vid_core_10';
reset role;
do $$ begin assert (select approval from quests where id = 'vid_core_10') = 'open', 'Spielerin kann nicht freigeben'; end $$;
set test.uid = '00000000-0000-0000-0000-000000000001'; set role authenticated;
update quests set approval = 'approved' where id = 'vid_core_10';
reset role;
do $$ begin
  assert (select active from quests where id = 'vid_core_10'), 'freigegeben = spielbar';
  update quests set approval = 'rejected' where id = 'vid_core_10';
  assert not (select active from quests where id = 'vid_core_10'), 'abgelehnt = nicht spielbar';
  -- active allein umgeht die Freigabe nicht
  update quests set active = true where id = 'vid_core_10';
  assert not (select active from quests where id = 'vid_core_10'), 'Freigabe entscheidet';
end $$;
-- Rest der Tests spielt mit freigegebenen Trainings
update quests set approval = 'approved';
