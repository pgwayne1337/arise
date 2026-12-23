import type { QuestDef } from './catalog.ts'

/*
 * Videotrainings: das ganze Workout läuft im eingebetteten YouTube-Video. Niveau, Aufteilung und Belohnungsfaktor (effort)
 * sind nach Titel und Kanal geschätzt. Dauer = Videolänge auf 5 Minuten gerundet.
 * review: true markiert Trainings, die der GM vor der Freigabe besonders genau ansehen soll.
 */
type Extra = Partial<Pick<QuestDef, 'minTier' | 'effort' | 'review' | 'intensity_tier'>>
const make = (track: string, split: QuestDef['split'], category: QuestDef['weekly_category']) =>
  (id: string, duration: number, video: string, title: string, description: string, extra: Extra = {}): QuestDef => ({
    id: `vid_${id}`, track, duration, video, title, description, split, weekly_category: category, intensity_tier: 'low', patterns: [],
    segments: [{ label: 'Videotraining', seconds: duration * 60, kind: 'work' }], ...extra,
  })

const strength = make('track_strength', [75, 10, 15], 'strength')
const cardio = make('track_endurance', [5, 70, 25], 'zone2')
// Yoga zählt bis zur Neuordnung der Bereiche zum Psycho-Bereich
const yoga = make('track_weightloss', [15, 15, 70], 'mobility')

const mid: Extra = { intensity_tier: 'moderate' }
const hard: Extra = { minTier: 'C', effort: 1.2, intensity_tier: 'high' }

export const VIDEO_QUESTS: QuestDef[] = [
  // Kraft
  strength('arme_20', 20, '4uhZzJldsGo', 'Brust, Schultern und Arme', 'Oberkörper für Einsteiger, ohne Geräte. Video von Gabi Fastner.'),
  strength('gewichte_25', 25, 'gMdqfjWCHsU', 'Kleine Gewichte, große Wirkung', 'Arme und Schultern im Stehen. Leichte Hanteln oder Flaschen. Video von Gabi Fastner.'),
  strength('statisch_15', 15, 'F-G0bU6UBIw', 'Statische Kraft im Stehen', 'Halten statt wiederholen, ohne Geräte. Video von Gabi Fastner.'),
  strength('po_15', 15, 'M5JYsdvygxI', 'Pilates für den Po', 'Ohne Kniebeugen und ohne Geräte. Video von Mady Morrison.', mid),
  strength('pilates_20', 20, 'SPEBWOFleOI', 'Pilates für den Einstieg', 'Ganzkörper auf der Matte. Video von Mady Morrison.'),
  strength('pilates_25', 25, '2l-dFdmThbM', 'Pilates im Atemfluss', 'Ruhige Kräftigung ohne Geräte. Video von Gabi Fastner.'),
  strength('core_10', 10, 'f-vouCZ5FUg', 'Pilates für die Körpermitte', 'Kurzes Core-Training für alle Niveaus. Video von Mady Morrison.', mid),
  strength('core_30', 30, 'Q4NDm3nD98Y', 'Core-Training für Einsteiger', 'Körpermitte in Ruhe aufbauen. Video von Gabi Fastner.'),
  strength('sixpack_1', 10, 'X3pwiaMlkpM', 'Sixpack Level 1', 'Der Einstieg in die vierteilige Reihe. Video von Sascha Huber.', { minTier: 'D', intensity_tier: 'moderate' }),
  strength('sixpack_2', 10, 'CzVuAPXPQLw', 'Sixpack Level 2', 'Zweite Stufe. Video von Sascha Huber.', { ...hard, effort: 1.1 }),
  strength('sixpack_3', 10, 'VN5kuoR0G_k', 'Sixpack Level 3', 'Dritte Stufe. Video von Sascha Huber.', { ...hard, minTier: 'B' }),
  strength('sixpack_4', 10, '3qHz932KZps', 'Sixpack Level 4', 'Die letzte Stufe. Video von Sascha Huber.', { ...hard, minTier: 'A', effort: 1.3 }),
  strength('oberkoerper_25', 25, 'W7xtSKhb6jk', 'Oberkörper mit Kurzhanteln', 'Intensiv, mit 2 Kurzhanteln. Video von Sascha Huber.', hard),
  strength('push_25', 25, '9DQ2W3F1FuQ', 'Push Day mit Kurzhanteln', 'Brust, Schultern, Trizeps. Video von Sascha Huber.', hard),
  strength('pull_25', 25, 'DUoBNd9yG4Q', 'Pull Day mit Kurzhanteln', 'Rücken und Bizeps. Video von Sascha Huber.', hard),
  strength('start_30', 30, 'd_gSS6TiKfk', 'Einfacher Start: Ganzkörper', 'Kräftigung für Anfänger, ohne Geräte. Video von Gabi Fastner.', { ...mid, review: true }),
  strength('einsteiger_25', 30, 'N9vFBXtldP8', 'Einsteiger-Workout: Ganzkörper', 'Ganzkörper auf der Matte, im Stehen, Sitzen und Liegen, ohne Geräte. Video von Gabi Fastner.', mid),
  strength('anfaenger_25', 25, 'wD4cehJp2A4', 'Ganzkörper für Anfänger', 'Ohne Geräte, etwas intensiver. Video von Sascha Huber.', { minTier: 'D', intensity_tier: 'high', effort: 1.1, review: true }),

  // Ausdauer
  cardio('weihnachtslauf_30', 30, 'g4aZ2b36W_o', 'Weihnachts-Walking', 'Rund 3.800 Schritte im Wohnzimmer. Video von Gabi Fastner.', mid),
  cardio('power_30', 30, 'Iw0f2X3ItnU', 'Power ohne Hüpfen', 'Rund 3.300 Schritte im Stehen. Video von Gabi Fastner.', mid),
  cardio('musik_35', 35, '9KBDoAS3xFE', 'Bewegung mit Musik', 'Cardio zu verschiedenen Musikstilen. Video von Gabi Fastner.', mid),
  cardio('choreo_30', 30, 'OT2SDYHYU3M', 'Choreografie leicht gemacht', 'Einfache Schritte werden zu einem kleinen Tanz. Video von Gabi Fastner.', mid),
  cardio('gelassen_20', 20, 'TlFZNp2B3iA', 'Gelassen fit', 'Sanfte Kraftausdauer im Stehen. Video von Gabi Fastner.'),
  cardio('fatburn_25', 25, 'w5RzSZza_oA', 'Fatburn ohne Springen', 'Sehr intensives Intervalltraining. Video von Sascha Huber.', { ...hard, review: true }),

  // Yoga
  yoga('yoga_morgen_10', 10, 's6Jazu4oXls', 'Yoga am Morgen: kurz', 'Den ganzen Körper dehnen und mobilisieren. Video von Mady Morrison.'),
  yoga('yoga_morgen_15', 15, 'qxIw2jGSiQQ', 'Yoga am Morgen', 'Ein guter Start in den Tag, auch für Anfänger. Video von Mady Morrison.'),
  yoga('yoga_abend_15', 15, 'AtQIr3QX4pY', 'Yoga am Abend', 'Zur Ruhe kommen und besser einschlafen. Video von Mady Morrison.', { effort: 0.8 }),
  yoga('yoga_ruecken_25', 25, 'p3Q_L90be2s', 'Yoga für den Rücken', 'Gegen Verspannungen, für Anfänger. Video von Mady Morrison.'),
  yoga('yoga_yin_30', 30, 'Vj8g1WpycAw', 'Yin Yoga für Anfänger', 'Lange Dehnungen und tiefe Entspannung. Video von Mady Morrison.', { effort: 0.7 }),

  // Katja Seifried
  strength('ks_ruecken_15', 15, 'UBnPrkgVIsg', 'Oberer Rücken und Arme', 'Kräftigung für eine bessere Haltung. Video von Katja Seifried.', mid),
  strength('ks_schultern_10', 10, 'g33XOwK784c', 'Schultern, Arme und Nacken', 'Kurzes Krafttraining im Stehen. Video von Katja Seifried.'),
  strength('ks_arme_20', 20, 'jj1AvV_6dxw', 'Arme und Schultern mit Hanteln', 'Mit 2 Kurzhanteln. Video von Katja Seifried.', { ...mid, minTier: 'D' }),
  strength('ks_core_arme_20', 20, 'XVisoamlHEI', 'Core und Arme im Stehen', 'Mit Hantel, ohne Matte. Video von Katja Seifried.', { ...mid, minTier: 'D', review: true }),
  strength('ks_core_20', 20, '0UHqNn-XJvg', 'Core-Pilates', 'Für eine starke Körpermitte. Video von Katja Seifried.', { ...mid, minTier: 'D' }),
  strength('ks_pilates_30', 30, 'UOKFNSz6mK4', 'Pilates für Einsteiger', 'Sanftes Ganzkörper-Workout. Video von Katja Seifried.'),
  strength('ks_bbp_20', 20, 'JgFkGojS-yw', 'Bauch, Beine, Po für Einsteiger', 'Gelenkschonend und ohne Springen. Video von Katja Seifried.', mid),
  yoga('ks_ruecken_20', 20, '3ahEL8zySis', 'Sanfte Rückenpflege', 'Wohltuende Übungen im Stand. Video von Katja Seifried.', { effort: 0.8 }),
  yoga('ks_yoga_20', 20, 'iOpYxXQQCjU', 'Achtsames Yoga', 'Sanfte Bewegung und innere Balance. Video von Katja Seifried.'),
  yoga('ks_mobility_15', 15, 'Ecs884l-2tw', 'Beweglich im Stehen', 'Entspanntes Dehnen für den ganzen Körper. Video von Katja Seifried.', { effort: 0.7 }),
  yoga('ks_nacken_15', 15, 'gJ4SnSD_Okc', 'Nacken und Schultern lösen', 'Mobilisation und Dehnung. Video von Katja Seifried.', { effort: 0.7 }),
  yoga('ks_dehnen_25', 25, 'fgzOOjJfo0s', 'Ganzkörper-Dehnung', 'Beweglichkeit und Entspannung. Video von Katja Seifried.', { effort: 0.7 }),

  // BodyKiss
  strength('bk_po_20', 20, 'nbsMmwi1dJA', 'Po-Training für Anfänger', 'Ohne Kniebeugen und ohne Geräte. Video von BodyKiss.', mid),
  strength('bk_beine_20', 20, 'fdeA6oH0B3s', 'Po und Beine ohne Kniebeugen', 'Gelenkschonend und ohne Springen. Video von BodyKiss.', { ...mid, minTier: 'D' }),
  strength('bk_bbp_20', 20, 'Gxj-29s0TdA', 'Bauch, Beine, Po', 'Gelenkschonend und ohne Springen. Video von BodyKiss.', { ...mid, minTier: 'D' }),
  cardio('bk_kurz_10', 10, 'Bh9hJJKPE4Y', 'Wohnzimmer-Workout', 'Kurz, gelenkschonend und ohne Springen. Video von BodyKiss.', mid),
  cardio('bk_abnehmen_30', 30, 'eo0eOeS5FNM', 'Fettverbrennung für Anfänger', 'Gelenkschonend und ohne Springen. Video von BodyKiss.', mid),
  cardio('bk_hiit_25', 25, 'Dl5sQ64p5pE', 'Intervalle ohne Springen', 'Gelenkschonend, aber intensiv. Video von BodyKiss.', { minTier: 'D', effort: 1.1, intensity_tier: 'high' }),
  cardio('bk_schritte_35', 35, 'IuyVE776lEQ', '5.000 Schritte im Wohnzimmer', 'Workout auf der Stelle. Video von BodyKiss.', { ...mid, minTier: 'D', review: true }),
  yoga('bk_yoga_10', 10, '7umIUB0CzW4', 'Yoga zum Lockerwerden', 'Verspannungen lösen, für Einsteiger. Video von BodyKiss.'),

  // Hula-Hoop
  cardio('hula_ks_15', 15, 'kFvDugkGzUE', 'Hula-Hoop für Einsteiger', 'Mit Kraftausdauer kombiniert. Video von Katja Seifried.', mid),
  cardio('hula_bk_15', 15, 'F9OHvu8tGJA', 'Hula-Hoop für die Körpermitte', 'Mit Aufwärmen. Video von BodyKiss.', mid),

  // growingannanas (englisch)
  strength('ga_arme_15', 15, 'CzrDRNcE45Y', 'Arme im Stehen', 'Für alle Niveaus, mit Hanteln oder Wasserflaschen. Englisches Video von growingannanas.', mid),
  strength('ga_po_25', 25, 'UkUvXHtxk9M', 'Po-Workout ohne Geräte', 'Gelenkschonend. Englisches Video von growingannanas.', { ...mid, minTier: 'D' }),
  cardio('ga_sanft_25', 25, 'GrWJStYFt7c', 'Ohne Kniebeugen, ohne Springen', 'Auch ohne Ausfallschritte. Englisches Video von growingannanas.', { ...mid, minTier: 'D' }),
  cardio('ga_voll_35', 35, '7896bmt7xdw', 'Ganzkörper ohne Springen', 'Ohne Kniebeugen und Ausfallschritte. Englisches Video von growingannanas.', { minTier: 'C', effort: 1.1, intensity_tier: 'high' }),
  cardio('ga_hiit_35', 35, 'z6BWfLVr_fA', 'Intervalle: sanft zu den Gelenken', 'Ohne Kniebeugen, Ausfallschritte und Sprünge. Englisches Video von growingannanas.', hard),
  cardio('ga_gute_laune_10', 10, '-PIPXeNzyIk', 'Gute-Laune-Cardio', 'Zur Musik, für Anfänger. Englisches Video von growingannanas.', { ...mid, review: true }),

  // FitnessBlender (englisch)
  cardio('fb_kickbox_10', 10, 'v0TziwMB3fk', 'Kickbox-Mix', 'Gelenkschonendes Cardio für Anfänger. Englisches Video von FitnessBlender.', mid),
  cardio('fb_cardio_10', 10, 'SibjPw9Khz4', 'Cardio zum Wohlfühlen', 'Lockerer Einstieg für Anfänger. Englisches Video von FitnessBlender.'),
]
