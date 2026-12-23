do $$ begin
  assert (select rank_override from pokemon_species where dex = 25) = 'S', 'GM-Rang nach Seed erhalten';
  assert (select gm_notes from pokemon_species where dex = 25) = 'Test', 'Notiz nach Seed erhalten';
end $$;
set test.uid = '00000000-0000-0000-0000-000000000002'; set role authenticated;
do $$ begin
  begin
    update pokemon_species set active = false where dex = 25;
    assert not found, 'Spielerin darf nicht ändern';
  end;
end $$;
reset role;
do $$ begin
  assert (select count(*) from quests where not is_custom and approval = 'approved' and active) = (select count(*) from quests where not is_custom), 'Freigaben nach Seed erhalten';
end $$;
