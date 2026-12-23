-- Bewertung der Spielerin
update quests set approval = 'approved' where id in ('vid_core_10', 'vid_po_15', 'str_30');
set test.uid = '00000000-0000-0000-0000-000000000002'; set role authenticated;
do $$ begin
  perform rate_quest('vid_core_10', 'too_hard');
  perform rate_quest('vid_po_15', 'disliked');
  begin
    perform rate_quest('vid_core_10', 'too_hard');
    assert false, 'nicht freigegebenes Training ist nicht bewertbar';
  exception when raise_exception then null;
  end;
  begin
    perform rate_quest('str_20', 'egal');
    assert false, 'unbekannte Bewertung';
  exception when raise_exception then null;
  end;
  begin
    insert into quest_feedback (user_id, quest_id, rating, from_rank) values (auth.uid(), 'str_20', 'disliked', 'E');
    assert false, 'kein direktes Schreiben';
  exception when insufficient_privilege then null;
  end;
  assert (select count(*) from quest_feedback) = 2, 'zwei Bewertungen';
end $$;
reset role;
do $$ begin
  assert (select min_tier_code = 'D' and approval = 'open' and not active from quests where id = 'vid_core_10'), 'zu schwer: Rang D und offen';
  assert (select from_rank from quest_feedback where quest_id = 'vid_core_10') = 'E', 'alter Rang gemerkt';
  assert (select min_tier_code = 'E' and approval = 'rejected' and not active from quests where id = 'vid_po_15'), 'Daumen runter: abgelehnt';
end $$;
\ir ../seed.sql
do $$ begin
  assert (select min_tier_code = 'D' and approval = 'open' from quests where id = 'vid_core_10'), 'Rang bleibt nach Seed';
end $$;
