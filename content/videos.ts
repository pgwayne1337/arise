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

const kraft = make('track_strength', { kraft: 80, core: 20 }, 'strength')
const core = make('track_core', { core: 75, kraft: 25 }, 'strength')
const fatburner = make('track_weightloss', { fatburner: 70, ausdauer: 30 }, 'hiit_hybrid')
const ausdauer = make('track_endurance', { ausdauer: 70, fatburner: 30 }, 'zone2')
const yoga = make('track_yoga', { yoga: 100 }, 'mobility')
const tanzen = make('track_dance', { tanzen: 75, ausdauer: 25 }, 'zone2')
// Kombis zahlen je zur Hälfte auf ihre beiden Startbereiche ein
const boxen = make('combo_str_spd', { kraft: 50, zeit: 50 }, 'strength')
const beine = make('combo_str_core', { kraft: 50, core: 50 }, 'strength')
const geraete = make('combo_str_end', { kraft: 50, ausdauer: 50 }, 'strength')
const atem = make('combo_yog_end', { yoga: 60, ausdauer: 40 }, 'mobility')

const mid: Extra = { intensity_tier: 'moderate' }
const hard: Extra = { minTier: 'C', effort: 1.2, intensity_tier: 'high' }

export const VIDEO_QUESTS: QuestDef[] = [
  // Gabi Fastner, Mady Morrison, Sascha Huber
  boxen('arme_20', 20, '4uhZzJldsGo', 'Brust, Schultern und Arme', 'Oberkörper für Einsteiger, ohne Geräte. Video von Gabi Fastner.'),
  geraete('gewichte_25', 25, 'gMdqfjWCHsU', 'Kleine Gewichte, große Wirkung', 'Arme und Schultern im Stehen. Leichte Hanteln oder Flaschen. Video von Gabi Fastner.'),
  kraft('statisch_15', 15, 'F-G0bU6UBIw', 'Statische Kraft im Stehen', 'Halten statt wiederholen, ohne Geräte. Video von Gabi Fastner.'),
  beine('po_15', 15, 'M5JYsdvygxI', 'Pilates für den Po', 'Ohne Kniebeugen und ohne Geräte. Video von Mady Morrison.', mid),
  kraft('pilates_20', 20, 'SPEBWOFleOI', 'Pilates für den Einstieg', 'Ganzkörper auf der Matte. Video von Mady Morrison.'),
  core('pilates_25', 25, '2l-dFdmThbM', 'Pilates im Atemfluss', 'Ruhige Kräftigung ohne Geräte. Video von Gabi Fastner.'),
  core('core_10', 10, 'f-vouCZ5FUg', 'Pilates für die Körpermitte', 'Kurzes Core-Training für alle Niveaus. Video von Mady Morrison.', mid),
  core('core_30', 30, 'Q4NDm3nD98Y', 'Core-Training für Einsteiger', 'Körpermitte in Ruhe aufbauen. Video von Gabi Fastner.'),
  core('sixpack_1', 10, 'X3pwiaMlkpM', 'Sixpack Level 1', 'Der Einstieg in die vierteilige Reihe. Video von Sascha Huber.', { minTier: 'D', intensity_tier: 'moderate' }),
  core('sixpack_2', 10, 'CzVuAPXPQLw', 'Sixpack Level 2', 'Zweite Stufe. Video von Sascha Huber.', { ...hard, effort: 1.1 }),
  core('sixpack_3', 10, 'VN5kuoR0G_k', 'Sixpack Level 3', 'Dritte Stufe. Video von Sascha Huber.', { ...hard, minTier: 'B' }),
  core('sixpack_4', 10, '3qHz932KZps', 'Sixpack Level 4', 'Die letzte Stufe. Video von Sascha Huber.', { ...hard, minTier: 'A', effort: 1.3 }),
  boxen('oberkoerper_25', 25, 'W7xtSKhb6jk', 'Oberkörper mit Kurzhanteln', 'Intensiv, mit 2 Kurzhanteln. Video von Sascha Huber.', hard),
  boxen('push_25', 25, '9DQ2W3F1FuQ', 'Push Day mit Kurzhanteln', 'Brust, Schultern, Trizeps. Video von Sascha Huber.', hard),
  boxen('pull_25', 25, 'DUoBNd9yG4Q', 'Pull Day mit Kurzhanteln', 'Rücken und Bizeps. Video von Sascha Huber.', hard),
  kraft('start_30', 30, 'd_gSS6TiKfk', 'Einfacher Start: Ganzkörper', 'Kräftigung für Anfänger, ohne Geräte. Video von Gabi Fastner.', { ...mid, review: true }),
  kraft('einsteiger_25', 30, 'N9vFBXtldP8', 'Einsteiger-Workout: Ganzkörper', 'Ganzkörper auf der Matte, im Stehen, Sitzen und Liegen, ohne Geräte. Video von Gabi Fastner.', mid),
  kraft('anfaenger_25', 25, 'wD4cehJp2A4', 'Ganzkörper für Anfänger', 'Ohne Geräte, etwas intensiver. Video von Sascha Huber.', { minTier: 'D', intensity_tier: 'high', effort: 1.1, review: true }),

  ausdauer('weihnachtslauf_30', 30, 'g4aZ2b36W_o', 'Weihnachts-Walking', 'Rund 3.800 Schritte im Wohnzimmer. Video von Gabi Fastner.', mid),
  fatburner('power_30', 30, 'Iw0f2X3ItnU', 'Power ohne Hüpfen', 'Rund 3.300 Schritte im Stehen. Video von Gabi Fastner.', mid),
  tanzen('musik_35', 35, '9KBDoAS3xFE', 'Bewegung mit Musik', 'Cardio zu verschiedenen Musikstilen. Video von Gabi Fastner.', mid),
  tanzen('choreo_30', 30, 'OT2SDYHYU3M', 'Choreografie leicht gemacht', 'Einfache Schritte werden zu einem kleinen Tanz. Video von Gabi Fastner.', mid),
  ausdauer('gelassen_20', 20, 'TlFZNp2B3iA', 'Gelassen fit', 'Sanfte Kraftausdauer im Stehen. Video von Gabi Fastner.'),
  fatburner('fatburn_25', 25, 'w5RzSZza_oA', 'Fatburn ohne Springen', 'Sehr intensives Intervalltraining. Video von Sascha Huber.', { ...hard, review: true }),

  yoga('yoga_morgen_10', 10, 's6Jazu4oXls', 'Yoga am Morgen: kurz', 'Den ganzen Körper dehnen und mobilisieren. Video von Mady Morrison.'),
  yoga('yoga_morgen_15', 15, 'qxIw2jGSiQQ', 'Yoga am Morgen', 'Ein guter Start in den Tag, auch für Anfänger. Video von Mady Morrison.'),
  atem('yoga_abend_15', 15, 'AtQIr3QX4pY', 'Yoga am Abend', 'Zur Ruhe kommen und besser einschlafen. Video von Mady Morrison.', { effort: 0.8 }),
  yoga('yoga_ruecken_25', 25, 'p3Q_L90be2s', 'Yoga für den Rücken', 'Gegen Verspannungen, für Anfänger. Video von Mady Morrison.'),
  atem('yoga_yin_30', 30, 'Vj8g1WpycAw', 'Yin Yoga für Anfänger', 'Lange Dehnungen und tiefe Entspannung. Video von Mady Morrison.', { effort: 0.7 }),

  // Katja Seifried
  kraft('ks_ruecken_15', 15, 'UBnPrkgVIsg', 'Oberer Rücken und Arme', 'Kräftigung für eine bessere Haltung. Video von Katja Seifried.', mid),
  kraft('ks_schultern_10', 10, 'g33XOwK784c', 'Schultern, Arme und Nacken', 'Kurzes Krafttraining im Stehen. Video von Katja Seifried.'),
  geraete('ks_arme_20', 20, 'jj1AvV_6dxw', 'Arme und Schultern mit Hanteln', 'Mit 2 Kurzhanteln. Video von Katja Seifried.', { ...mid, minTier: 'D' }),
  core('ks_core_arme_20', 20, 'XVisoamlHEI', 'Core und Arme im Stehen', 'Mit Hantel, ohne Matte. Video von Katja Seifried.', { ...mid, minTier: 'D', review: true }),
  core('ks_core_20', 20, '0UHqNn-XJvg', 'Core-Pilates', 'Für eine starke Körpermitte. Video von Katja Seifried.', { ...mid, minTier: 'D' }),
  kraft('ks_pilates_30', 30, 'UOKFNSz6mK4', 'Pilates für Einsteiger', 'Sanftes Ganzkörper-Workout. Video von Katja Seifried.'),
  beine('ks_bbp_20', 20, 'JgFkGojS-yw', 'Bauch, Beine, Po für Einsteiger', 'Gelenkschonend und ohne Springen. Video von Katja Seifried.', mid),
  yoga('ks_ruecken_20', 20, '3ahEL8zySis', 'Sanfte Rückenpflege', 'Wohltuende Übungen im Stand. Video von Katja Seifried.', { effort: 0.8 }),
  yoga('ks_yoga_20', 20, 'iOpYxXQQCjU', 'Achtsames Yoga', 'Sanfte Bewegung und innere Balance. Video von Katja Seifried.'),
  yoga('ks_mobility_15', 15, 'Ecs884l-2tw', 'Beweglich im Stehen', 'Entspanntes Dehnen für den ganzen Körper. Video von Katja Seifried.', { effort: 0.7 }),
  yoga('ks_nacken_15', 15, 'gJ4SnSD_Okc', 'Nacken und Schultern lösen', 'Mobilisation und Dehnung. Video von Katja Seifried.', { effort: 0.7 }),
  yoga('ks_dehnen_25', 25, 'fgzOOjJfo0s', 'Ganzkörper-Dehnung', 'Beweglichkeit und Entspannung. Video von Katja Seifried.', { effort: 0.7 }),

  // BodyKiss
  beine('bk_po_20', 20, 'nbsMmwi1dJA', 'Po-Training für Anfänger', 'Ohne Kniebeugen und ohne Geräte. Video von BodyKiss.', mid),
  beine('bk_beine_20', 20, 'fdeA6oH0B3s', 'Po und Beine ohne Kniebeugen', 'Gelenkschonend und ohne Springen. Video von BodyKiss.', { ...mid, minTier: 'D' }),
  beine('bk_bbp_20', 20, 'Gxj-29s0TdA', 'Bauch, Beine, Po', 'Gelenkschonend und ohne Springen. Video von BodyKiss.', { ...mid, minTier: 'D' }),
  ausdauer('bk_kurz_10', 10, 'Bh9hJJKPE4Y', 'Wohnzimmer-Workout', 'Kurz, gelenkschonend und ohne Springen. Video von BodyKiss.', mid),
  fatburner('bk_abnehmen_30', 30, 'eo0eOeS5FNM', 'Fettverbrennung für Anfänger', 'Gelenkschonend und ohne Springen. Video von BodyKiss.', mid),
  fatburner('bk_hiit_25', 25, 'Dl5sQ64p5pE', 'Intervalle ohne Springen', 'Gelenkschonend, aber intensiv. Video von BodyKiss.', { minTier: 'D', effort: 1.1, intensity_tier: 'high' }),
  ausdauer('bk_schritte_35', 35, 'IuyVE776lEQ', '5.000 Schritte im Wohnzimmer', 'Workout auf der Stelle. Video von BodyKiss.', { ...mid, minTier: 'D', review: true }),
  yoga('bk_yoga_10', 10, '7umIUB0CzW4', 'Yoga zum Lockerwerden', 'Verspannungen lösen, für Einsteiger. Video von BodyKiss.'),

  tanzen('hula_ks_15', 15, 'kFvDugkGzUE', 'Hula-Hoop für Einsteiger', 'Mit Kraftausdauer kombiniert. Video von Katja Seifried.', mid),
  tanzen('hula_bk_15', 15, 'F9OHvu8tGJA', 'Hula-Hoop für die Körpermitte', 'Mit Aufwärmen. Video von BodyKiss.', mid),

  // growingannanas (englisch)
  boxen('ga_arme_15', 15, 'CzrDRNcE45Y', 'Arme im Stehen', 'Für alle Niveaus, mit Hanteln oder Wasserflaschen. Englisches Video von growingannanas.', mid),
  beine('ga_po_25', 25, 'UkUvXHtxk9M', 'Po-Workout ohne Geräte', 'Gelenkschonend. Englisches Video von growingannanas.', { ...mid, minTier: 'D' }),
  fatburner('ga_sanft_25', 25, 'GrWJStYFt7c', 'Ohne Kniebeugen, ohne Springen', 'Auch ohne Ausfallschritte. Englisches Video von growingannanas.', { ...mid, minTier: 'D' }),
  fatburner('ga_voll_35', 35, '7896bmt7xdw', 'Ganzkörper ohne Springen', 'Ohne Kniebeugen und Ausfallschritte. Englisches Video von growingannanas.', { minTier: 'C', effort: 1.1, intensity_tier: 'high' }),
  fatburner('ga_hiit_35', 35, 'z6BWfLVr_fA', 'Intervalle: sanft zu den Gelenken', 'Ohne Kniebeugen, Ausfallschritte und Sprünge. Englisches Video von growingannanas.', hard),
  tanzen('ga_gute_laune_10', 10, '-PIPXeNzyIk', 'Gute-Laune-Cardio', 'Zur Musik, für Anfänger. Englisches Video von growingannanas.', { ...mid, review: true }),

  // FitnessBlender (englisch)
  boxen('fb_kickbox_10', 10, 'v0TziwMB3fk', 'Kickbox-Mix', 'Gelenkschonendes Cardio für Anfänger. Englisches Video von FitnessBlender.', mid),
  fatburner('fb_cardio_10', 10, 'SibjPw9Khz4', 'Cardio zum Wohlfühlen', 'Lockerer Einstieg für Anfänger. Englisches Video von FitnessBlender.'),
]
