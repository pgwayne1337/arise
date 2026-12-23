-- Videotraining: Das Workout läuft komplett in einem eingebetteten YouTube-Video
alter table quests add column video_id text check (video_id ~ '^[A-Za-z0-9_-]{11}$');
comment on column quests.video_id is 'YouTube-Video-ID. Gesetzt = Videotraining ohne Abschnitts-Timer';
