import type { QuestDef } from './catalog.ts'

/*
 * Videotrainings: das ganze Workout läuft im eingebetteten YouTube-Video. Niveau, Aufteilung und Belohnungsfaktor (effort)
 * sind nach Titel und Kanal geschätzt. Dauer = Videolänge auf 5 Minuten gerundet.
 * review: true legt das Training ausgeschaltet an, der GM sieht es an und schaltet es unter "Videos" ein.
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
  strength('einsteiger_25', 25, 'N9vFBXtldP8', 'Einsteiger-Workout: Ganzkörper', 'Kraft und Fitness, ohne Geräte. Video von Gabi Fastner.', { ...mid, review: true }),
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

  // FitnessBlender (englisch)
  strength('fb_oberkoerper_10', 10, 'xRt4LSANIoU', 'Oberkörper kurz und knackig', 'Mit Kurzhanteln. Englisches Video von FitnessBlender.', { ...mid, minTier: 'D' }),
  strength('fb_arme_20', 20, 'NDw5dxst_ls', 'Starke Arme', 'Arme, Schultern, Brust und oberer Rücken. Englisches Video von FitnessBlender.', { ...mid, minTier: 'D' }),
  strength('fb_core_15', 15, 'eZoRFLJ89nQ', 'Starke Körpermitte', 'Kraft und Stabilität. Englisches Video von FitnessBlender.', { ...mid, minTier: 'D' }),
  strength('fb_bauch_10', 10, '08Bi8hMdwa4', 'Bauchtraining im Stehen', 'Ganz ohne Matte. Englisches Video von FitnessBlender.', { ...mid, review: true }),
  cardio('fb_kickbox_10', 10, 'v0TziwMB3fk', 'Kickbox-Mix', 'Gelenkschonendes Cardio für Anfänger. Englisches Video von FitnessBlender.', mid),
  cardio('fb_cardio_10', 10, 'SibjPw9Khz4', 'Cardio zum Wohlfühlen', 'Lockerer Einstieg für Anfänger. Englisches Video von FitnessBlender.'),
  cardio('fb_cardio_25', 25, 'gvLAtoKVvAM', 'Ruhiges Cardio für Anfänger', 'Geringe Belastung, mittlere Länge. Englisches Video von FitnessBlender.', { ...mid, review: true }),
  cardio('fb_leise_20', 20, 'YaJryQEsT94', 'Leises Cardio ohne Hüpfen', 'Auch für die Mietwohnung. Englisches Video von FitnessBlender.', { ...mid, review: true }),
  cardio('fb_core_cardio_30', 30, 'mVWc2l4byiQ', 'Core und sanftes Cardio', 'Ausdauer und Körpermitte ohne Geräte. Englisches Video von FitnessBlender.', { ...mid, minTier: 'D', review: true }),
  yoga('fb_dehnen_15', 15, 'P8DOZRtIIEQ', 'Dehnen zum Wohlfühlen', 'Entspannter Ausklang. Englisches Video von FitnessBlender.', { effort: 0.7 }),
  yoga('fb_dehnen_30', 30, 'tf77HZVDI80', 'Dehnen für guten Schlaf', 'Ganzkörper, zum Stressabbau. Englisches Video von FitnessBlender.', { effort: 0.7 }),
]
