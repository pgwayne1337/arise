-- Poke-Bowl vom GM. Der Seed füllt nur einen leeren Shop, deshalb hier für bestehende Datenbanken.
insert into shop_items (type, title, description, calories, prep_time_min, ingredients, sort_order)
select 'meal', 'Poke-Bowl mit Räuchertofu',
  'Glasnudeln, Räuchertofu, Edamame, Kichererbsen, Avocado und knackiges Gemüse mit Erdnuss-Soja-Dressing. Ohne Öl.',
  730, 20,
  '50 g Glasnudeln (trocken), 50 g Räuchertofu, 40 g Edamame (ohne Schale), 40 g Kichererbsen (gegart), 1/2 Avocado, 1/3 Gurke, 1/2 Spitzpaprika, 1/2 Zwiebel, 1 großer EL Rotkohl, 1 EL Erdnussmus, 3 TL Sojasauce, kein Öl',
  14
where exists (select 1 from shop_items)
  and not exists (select 1 from shop_items where title = 'Poke-Bowl mit Räuchertofu');
