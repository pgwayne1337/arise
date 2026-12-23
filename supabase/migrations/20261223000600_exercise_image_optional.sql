-- Gehen, Tempo und Atmung brauchen kein Bild, sie gelten in der Freigabeliste nicht als Lücke
alter table exercises add column image_optional boolean not null default false;
