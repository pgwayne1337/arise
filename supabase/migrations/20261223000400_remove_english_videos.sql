-- Englische Videotrainings, für die es deutsche Alternativen gibt (nur solange sie nicht benutzt wurden)
delete from quests q
where q.id in ('vid_fb_oberkoerper_10', 'vid_fb_arme_20', 'vid_fb_core_15', 'vid_fb_bauch_10', 'vid_fb_cardio_25', 'vid_fb_leise_20',
  'vid_fb_core_cardio_30', 'vid_fb_dehnen_15', 'vid_fb_dehnen_30')
  and not exists (select 1 from quest_logs l where l.quest_id = q.id);
