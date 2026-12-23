// Inhalte aus dem Quest- & Daily-Katalog (Dez. 2026). Wird per `npm run seed:gen` zu supabase/seed.sql.
export type SegmentKind = 'warmup' | 'work' | 'rest' | 'cooldown'
export interface Segment {
  label: string; seconds: number; kind: SegmentKind
  /** Ohne Zeitlimit: Stoppuhr statt Countdown, seconds ist nur eine Schätzung */
  untimed?: boolean
}

const wu = (label: string, seconds: number): Segment => ({ label, seconds, kind: 'warmup' })
const cd = (label: string, seconds: number): Segment => ({ label, seconds, kind: 'cooldown' })
const w = (label: string, seconds: number): Segment => ({ label, seconds, kind: 'work' })
/** Wiederholungen ohne Zeitlimit, die Sekunden sind geschätzt */
const free = (label: string, seconds: number): Segment => ({ label, seconds, kind: 'work', untimed: true })
const p = (seconds: number, label = 'Pause'): Segment => ({ label, seconds, kind: 'rest' })
const rounds = (n: number, items: Segment[]): Segment[] => Array.from({ length: n }, () => items).flat()
/** Stationen mit festem Arbeit/Pause-Verhältnis */
const circuit = (n: number, work: number, rest: number, names: string[], restLabel = 'Pause'): Segment[] =>
  rounds(n, names.flatMap((nm) => [w(nm, work), p(rest, restLabel)]))

/** Kurzname im Katalog -> Startbereich */
export const AREAS = {
  kraft: 'track_strength', core: 'track_core', fatburner: 'track_weightloss', ausdauer: 'track_endurance',
  zeit: 'track_speed', outdoor: 'track_outdoor', yoga: 'track_yoga', tanzen: 'track_dance',
} as const
/** XP-Aufteilung in Prozent, Summe 100. Kombis zahlen auf ihre beiden Startbereiche ein. */
export type Split = Partial<Record<keyof typeof AREAS, number>>
const splitJson = (split: Split) => Object.fromEntries(Object.entries(split).map(([k, v]) => [AREAS[k as keyof typeof AREAS], v]))
const EVEN_SPLIT: Split = { kraft: 13, core: 13, fatburner: 13, ausdauer: 13, zeit: 12, outdoor: 12, yoga: 12, tanzen: 12 }

export interface QuestDef {
  id: string
  title: string
  description: string
  track: string
  duration: number
  /** YouTube-ID: das ganze Workout läuft im Video. Intensität und Belohnung sind dann geschätzt. */
  video?: string
  /** Belohnungsfaktor für sehr lockere Einheiten (Standard 1) */
  effort?: number
  /** Inhalt nach Titel unklar, der GM soll vor der Freigabe genauer hinsehen */
  review?: boolean
  /** Ab diesem Rang im Bereich spielbar (Standard E). Bei Kombis zählt der niedrigere Rang der beiden Startbereiche. */
  minTier?: 'E' | 'D' | 'C' | 'B' | 'A' | 'S'
  split: Split
  weekly_category: 'strength' | 'zone2' | 'hiit_hybrid' | 'mobility'
  intensity_tier: 'low' | 'moderate' | 'high'
  patterns: string[]
  segments: Segment[]
}

/** Belohnung nach Dauer: lange Trainings zahlen pro Minute mehr */
export const QUEST_REWARD: Record<number, { points: number; xp: number }> = {
  5: { points: 20, xp: 30 },
  10: { points: 45, xp: 70 },
  15: { points: 70, xp: 110 },
  20: { points: 100, xp: 155 },
  25: { points: 130, xp: 205 },
  30: { points: 165, xp: 255 },
  35: { points: 200, xp: 310 },
  40: { points: 240, xp: 370 },
}

// Kniefreundlich: keine Sprünge, tiefen Kniebeugen, Ausfallschritte oder Drehungen auf dem Standbein.
// Beine stattdessen über Stuhl-Aufstehen, Beinstrecken im Sitzen, Hüftheben, Kreuzheben und Abspreizen.
export const QUESTS: QuestDef[] = [
  { id: 'str_05', track: 'track_strength', duration: 5, title: 'Kraft-Snack: Ganzkörper-Aktivierung',
    description: 'Beine, Brust und Po in 5 Minuten. Du brauchst nur einen stabilen Stuhl.',
    split: { kraft: 70, core: 20, fatburner: 10 }, weekly_category: 'strength', intensity_tier: 'low', patterns: ['squat', 'h_push', 'hinge'],
    segments: [wu('Armkreisen + Schulterblatt-Ziehen', 30),
      ...rounds(2, [w('Aufstehen vom Stuhl', 30), p(10, 'Wechsel'), w('Wand-/Knie-Liegestütze', 30), p(10, 'Wechsel'), w('Glute Bridge', 30), p(10, 'Wechsel')]),
      cd('Brustöffner & tiefes Atmen', 30)] },
  { id: 'str_10', track: 'track_core', duration: 10, title: 'Rücken & Core Stabilisator',
    description: 'Zug-Muster und Core. Upgrade: Widerstandsband Pull-Apart.',
    split: { core: 70, kraft: 30 }, weekly_category: 'strength', intensity_tier: 'low', patterns: ['h_pull', 'v_pull', 'core'],
    segments: [wu('Katze-Kuh', 30), wu('Schulterkreisen', 30), wu('Schulterblatt-Liegestütz', 30),
      ...rounds(3, [w('Y-T-W in Bauchlage', 35), p(15), w('Schneeengel in Bauchlage', 35), p(15), w('Dead Bug', 35), p(15)]),
      cd("Kindhaltung", 30), cd('Brustdehnung', 30)] },
  { id: 'str_20', track: 'track_strength', duration: 20, title: 'Komplett-Kraft A: Alle Grundmuster',
    description: '3 Runden × 5 Übungen, 30 Sek. Arbeit, 30 Sek. Pause. Stuhl und leichte Hanteln oder Flaschen.',
    split: { kraft: 75, core: 15, ausdauer: 10 }, weekly_category: 'strength', intensity_tier: 'low', patterns: ['squat', 'h_push', 'h_pull', 'hinge', 'core'],
    segments: [wu('Marschieren am Platz', 60), wu('Hüft- & Schulterkreisen', 60), wu('Wandgleiten mit den Armen', 60),
      ...circuit(3, 30, 30, ['Aufstehen vom Stuhl', 'Wand-/Knie-Liegestütz', 'Rudern mit Hanteln oder Flaschen', 'Glute Bridge', 'Dead Bug']),
      cd('Hüftbeuger links', 30), cd('Hüftbeuger rechts', 30), cd('Brust', 30), cd('Auslockern', 30)] },
  { id: 'str_30_e', track: 'track_strength', duration: 30, title: 'Grundkraft: Fundament',
    description: 'Ein Block im Stehen und Sitzen, ein Block auf der Matte. So viel Pause wie Arbeit.',
    split: { kraft: 75, core: 20, fatburner: 5 }, weekly_category: 'strength', intensity_tier: 'low', patterns: ['squat', 'h_push', 'h_pull', 'hinge', 'core'],
    segments: [wu('Marschieren am Platz', 90), wu('Hüft- & Schulterkreisen', 60), wu('Katze-Kuh', 90),
      ...circuit(3, 30, 30, ['Aufstehen vom Stuhl', 'Wand-/Knie-Liegestütz', 'Rudern mit Hanteln oder Flaschen', 'Beinstrecken im Sitzen']),
      p(60, 'Wechsel auf die Matte'),
      ...circuit(2, 30, 30, ['Glute Bridge', 'Dead Bug', 'Seitliches Beinheben links', 'Seitliches Beinheben rechts', 'Bird Dog']),
      cd('Brust & Schultern dehnen', 60), cd('Beinrückseite dehnen', 60), cd('Bauchatmung', 60)] },
  { id: 'str_40_e', track: 'track_strength', duration: 40, title: 'Grundkraft: Ganzkörper lang',
    description: 'Viel Übungszeit bei leichter Last. Technik geht vor Tempo.',
    split: { kraft: 70, core: 20, ausdauer: 10 }, weekly_category: 'strength', intensity_tier: 'low', patterns: ['squat', 'h_push', 'h_pull', 'hinge', 'core'],
    segments: [wu('Marschieren am Platz', 120), wu('Hüft- & Schulterkreisen', 60), wu('Katze-Kuh', 60), wu('Wandgleiten mit den Armen', 60),
      ...circuit(3, 30, 30, ['Aufstehen vom Stuhl', 'Wand-/Knie-Liegestütz', 'Rudern mit Hanteln oder Flaschen', 'Beinstrecken im Sitzen', 'Wadenheben im Stand']),
      p(60, 'Wechsel auf die Matte'),
      ...circuit(2, 30, 30, ['Glute Bridge', 'Dead Bug', 'Seitliches Beinheben links', 'Seitliches Beinheben rechts', 'Bird Dog', 'Plank auf den Knien', 'Schneeengel in Bauchlage']),
      cd('Brust & Schultern dehnen', 90), cd('Beinrückseite dehnen', 90), cd('Bauchatmung', 120)] },
  { id: 'str_30', track: 'track_strength', duration: 30, minTier: 'D', title: 'Push/Pull + Untere Kette',
    description: 'Drei Blöcke: Po und Beinrückseite, Oberkörper, Core & Zug. Mit 2 Kurzhanteln.',
    split: { kraft: 75, core: 20, fatburner: 5 }, weekly_category: 'strength', intensity_tier: 'moderate', patterns: ['hinge', 'h_push', 'h_pull', 'v_push', 'core'],
    segments: [wu('Puls hochfahren', 60), wu('Schulter-Mobility', 60), wu('Hüftbeugen ohne Gewicht', 60), wu('10× Glute Bridge + 5× Wand-Liegestütze', 60),
      ...rounds(3, [w('Kreuzheben mit Kurzhanteln', 40), p(20), w('Single-Leg Glute Bridge', 40), p(20)]),
      p(60, 'Wechsel'),
      ...rounds(3, [w('Liegestütze', 45), p(15), w('Rudern mit Hanteln oder Flaschen', 45), p(15), w('Schulterdrücken mit Hanteln oder Flaschen', 40), p(20)]),
      p(60, 'Wechsel'),
      ...rounds(2, [w('Side Plank links', 40), p(20), w('Side Plank rechts', 40), p(20), w('W halten in Bauchlage', 40), p(20)]),
      cd('Thoracic Open-Book', 60), cd('Beinrückseite dehnen', 60), cd('Bauchatmung', 60)] },
  { id: 'str_40', track: 'track_strength', duration: 40, minTier: 'C', title: 'Ganzkörper-Volumen (6 Muster)',
    description: 'Alle Grundmuster + Core. Mit 2 Kurzhanteln.',
    split: { kraft: 75, core: 20, fatburner: 5 }, weekly_category: 'strength', intensity_tier: 'moderate', patterns: ['hinge', 'h_push', 'h_pull', 'v_push', 'v_pull', 'core'],
    segments: [wu('Lockeres Aufwärmen', 90), wu('Katze-Kuh, Open-Book, Wandgleiten mit den Armen', 120), wu('Leichte Aufwärmsätze', 90),
      ...rounds(3, [w('Kreuzheben mit Kurzhanteln', 45), p(45), w('Liegestütz', 45), p(45)]),
      p(60, 'Wechsel'),
      ...rounds(3, [w('Glute Bridge / Hip Thrust', 45), p(45), w('Türtuch-Rudern / Y-T-W in Bauchlage', 45), p(45)]),
      p(60, 'Wechsel'),
      ...circuit(2, 40, 20, ['Pike Push-up', 'Y-W-Zug in Bauchlage', 'Dead Bug', 'Side Plank links/rechts', 'Bird Dog']),
      cd('Brust & Lat dehnen', 60), cd('Hüftbeuger dehnen', 60), cd('Gesäß & Beinrückseite dehnen', 120), cd('Atmung', 60)] },

  { id: 'end_05', track: 'track_speed', duration: 5, title: 'Puls-Kick',
    description: 'Drei kurze Spitzen ohne Sprünge. Kein Equipment.',
    split: { zeit: 70, ausdauer: 20, fatburner: 10 }, weekly_category: 'hiit_hybrid', intensity_tier: 'low', patterns: [],
    segments: [wu('Lockeres Gehen am Platz + Armkreisen', 60),
      ...rounds(3, [w('Zügig: Knieheben im Marsch oder Step-Jacks', 30), p(30, 'Lockeres Gehen')]),
      cd('Ruhiges Gehen & Ausatmen', 60)] },
  { id: 'end_10_e', track: 'track_endurance', duration: 10, title: 'Cardio ohne Sprünge',
    description: 'Vier einfache Aerobic-Schritte mit Gehpausen. Wohnungstauglich.',
    split: { ausdauer: 70, fatburner: 30 }, weekly_category: 'zone2', intensity_tier: 'low', patterns: [],
    segments: [wu('Marschieren + Armkreisen', 60),
      w('Step-Touch', 60), p(60, 'Lockeres Gehen'), w('Knieheben im Marsch', 60), p(60, 'Lockeres Gehen'),
      w('Step-Jacks', 60), p(60, 'Lockeres Gehen'), w('Step-Touch', 60), p(60, 'Lockeres Gehen'),
      cd('Ausgehen + Wadendehnung', 60)] },
  { id: 'end_20_e', track: 'track_outdoor', duration: 20, title: 'Geh-Intervalle',
    description: '7 × 1 Min. sehr zügig, dazwischen locker. Draußen oder Laufband.',
    split: { outdoor: 70, ausdauer: 20, fatburner: 10 }, weekly_category: 'zone2', intensity_tier: 'low', patterns: [],
    segments: [wu('Zügiges Gehen', 180), ...rounds(7, [w('Sehr zügiges Gehen', 60), p(60, 'Lockeres Gehen')]),
      cd('Ausgehen + Waden-/Oberschenkeldehnung', 180)] },
  { id: 'end_10', track: 'track_speed', duration: 10, minTier: 'D', title: 'Low-Impact-Intervall',
    description: '4 × 60 s fordernd (~80 % HFmax), ohne Sprünge.',
    split: { zeit: 60, ausdauer: 20, fatburner: 20 }, weekly_category: 'hiit_hybrid', intensity_tier: 'moderate', patterns: [],
    segments: [wu('Marschieren + Armkreisen', 60),
      w('Zügige Step-Jacks', 60), p(60, 'Lockeres Gehen'), w('Zügiges Knieheben', 60), p(60, 'Lockeres Gehen'),
      w('Walkout', 60), p(60, 'Lockeres Gehen'), w('Zügige Step-Jacks', 60), p(60, 'Lockeres Gehen'),
      cd('Ausgehen + Wadendehnung', 60)] },
  { id: 'end_20', track: 'track_outdoor', duration: 20, minTier: 'D', title: 'Walk-Jog-Progression',
    description: 'Einsteiger-Intervalle Joggen/Gehen. Outdoor, Laufband oder Rad.',
    split: { outdoor: 65, ausdauer: 25, fatburner: 10 }, weekly_category: 'zone2', intensity_tier: 'moderate', patterns: [],
    segments: [wu('Zügiges Gehen', 180), ...rounds(7, [w('Lockeres Joggen (RPE 6)', 60), p(60, 'Gehen (RPE 3)')]),
      cd('Ausgehen + Waden-/Oberschenkeldehnung', 180)] },
  { id: 'end_30', track: 'track_outdoor', duration: 30, title: 'Zone-2-Grundlagenausdauer',
    description: 'Zügiges Gehen, Rad oder Crosstrainer. Ganze Sätze müssen noch gehen.',
    split: { outdoor: 70, ausdauer: 20, fatburner: 10 }, weekly_category: 'zone2', intensity_tier: 'low', patterns: [],
    segments: [wu('Langsam einwalken / einradeln', 240), w('Gleichmäßig in Zone 2', 1320),
      cd('Ausgehen + Waden und Hüfte dehnen', 240)] },
  { id: 'end_40_e', track: 'track_outdoor', duration: 40, title: 'Lange Runde',
    description: 'Eine lange, gleichmäßige Runde zu Fuß oder auf dem Rad. Dauer zählt, nicht Tempo.',
    split: { outdoor: 70, ausdauer: 20, fatburner: 10 }, weekly_category: 'zone2', intensity_tier: 'low', patterns: [],
    segments: [wu('Langsam einwalken / einradeln', 300), w('Gleichmäßig in Zone 2', 1800),
      cd('Ausgehen + Waden-/Oberschenkeldehnung', 300)] },
  { id: 'end_40', track: 'combo_out_end', duration: 40, minTier: 'B', title: 'Norwegian 4×4 (VO2max)',
    description: '4 × 4 Min. bei 90–95 % HFmax. Am besten auf dem Rad, Crosstrainer oder bergauf gehend.',
    split: { outdoor: 45, ausdauer: 45, fatburner: 10 }, weekly_category: 'hiit_hybrid', intensity_tier: 'high', patterns: [],
    segments: [wu('Locker eingehen / radeln (60–70 % HFmax)', 600),
      w('Hart, aber konstant (90–95 % HFmax)', 240), p(180, 'Aktive Erholung (~70 % HFmax)'),
      w('Hart, aber konstant (90–95 % HFmax)', 240), p(180, 'Aktive Erholung (~70 % HFmax)'),
      w('Hart, aber konstant (90–95 % HFmax)', 240), p(180, 'Aktive Erholung (~70 % HFmax)'),
      w('Hart, aber konstant (90–95 % HFmax)', 240),
      cd('Locker ausgehen / ausradeln', 300)] },

  { id: 'wt_05', track: 'combo_out_dnc', duration: 5, title: 'Alltags-Reset: Mobility & Check',
    description: 'Stressabbau, Haltung, Habit-Trigger.',
    split: { outdoor: 40, tanzen: 40, yoga: 20 }, weekly_category: 'mobility', intensity_tier: 'low', patterns: ['core'],
    segments: [wu('Schulter-, Nacken- & Wirbelsäulenkreisen', 60), w('Katze-Kuh', 60), w('Hüftkreisen im Stand', 60),
      w('Langsame Good Mornings', 60), cd('4-4-6-Atmung', 60)] },
  { id: 'wt_10', track: 'combo_out_dnc', duration: 10, title: 'NEAT-Boost: Walk + Stretch',
    description: '~1.000 Zusatzschritte, ideal nach einer Mahlzeit.',
    split: { outdoor: 50, tanzen: 40, fatburner: 10 }, weekly_category: 'zone2', intensity_tier: 'low', patterns: [],
    segments: [w('Zügiges Gehen (durch die Nase atmen)', 480), cd('Hüftbeuger- & Wadendehnung im Stand', 120)] },
  { id: 'wt_20', track: 'combo_str_wt', duration: 20, title: 'Muskelerhalt-Light + Flow',
    description: 'Defizit-tauglicher Muskelerhalt ohne Erschöpfung.',
    split: { kraft: 45, fatburner: 45, core: 10 }, weekly_category: 'strength', intensity_tier: 'low', patterns: ['squat', 'h_push', 'hinge', 'h_pull', 'core'],
    segments: [wu('Gehen am Platz, Schulter-/Hüftkreisen', 180),
      ...rounds(2, [...circuit(1, 40, 20, ['Aufstehen vom Stuhl', 'Wand-/Knie-Liegestütz', 'Glute Bridge', 'T-W in Bauchlage', 'Bird Dog'], 'Ruhige Pause'), w('Lockeres Marschieren', 120)]),
      cd('Brustkorb, Beinrückseite, ruhiges Atmen', 180)] },
  { id: 'wt_30', track: 'track_outdoor', duration: 30, title: 'Low-Stress Fettverbrennung (Zone 2)',
    description: 'Gesprächstempo, minimiert kompensatorischen Hunger.',
    split: { outdoor: 65, fatburner: 35 }, weekly_category: 'zone2', intensity_tier: 'low', patterns: [],
    segments: [wu('Entspanntes Einwalken', 180), w('Zügiges Gehen, Incline-Walk oder leichtes Radeln (locker)', 1440),
      cd('Ausgehen + Hüft-/Wadendehnung', 180)] },
  { id: 'wt_40', track: 'track_weightloss', duration: 40, title: 'Stoffwechsel-Basis: Zone 2 + Mobility',
    description: 'Verbrauch, Gelenkpflege und Erholung.',
    split: { fatburner: 60, outdoor: 25, yoga: 15 }, weekly_category: 'zone2', intensity_tier: 'low', patterns: ['core'],
    segments: [wu('Lockeres Gehen', 180), w('Zone-2-Gehen / Walking-Pad / Rad (locker)', 1320),
      ...rounds(2, [w('Katze-Kuh', 60), w('Bird Dog', 60), w('Open-Book links', 60), w('Open-Book rechts', 60),
        w('Thread the Needle', 60), w("Kindhaltung / Brust", 60)]),
      cd('Box-Breathing / 4-7-8', 180)] },

  { id: 'vid_yoga_15', track: 'track_yoga', duration: 15, video: 'zSqsVmMdODo', title: 'Yoga für den Einstieg: Ganzkörper',
    description: 'Dehnung für den ganzen Körper. Video von Laufen und Dehnen.',
    split: { yoga: 100 }, weekly_category: 'mobility', intensity_tier: 'low', patterns: [], segments: [w('Videotraining', 900)] },
  { id: 'vid_yoga_30_flow', track: 'track_yoga', duration: 30, video: 'UAOVEEKYTEA', title: 'Sanfter Yoga-Flow',
    description: 'Ruhiger Flow ohne Kniebeugen, 25 bis 30 Minuten. Video von FIT&BALANCED.',
    split: { yoga: 90, core: 10 }, weekly_category: 'mobility', intensity_tier: 'low', patterns: [], segments: [w('Videotraining', 1800)] },
  { id: 'vid_yoga_30_liegen', track: 'combo_yog_end', duration: 30, video: 'yyglB8F7d1M', effort: 0.7, title: 'Yoga nur im Liegen',
    description: 'Entspannung und Dehnung auf der Matte. Gut für müde Tage. Video von YOGABASICS.',
    split: { yoga: 60, ausdauer: 40 }, weekly_category: 'mobility', intensity_tier: 'low', patterns: [], segments: [w('Videotraining', 1800)] },

  { id: 'cse_05', track: 'track_speed', duration: 5, title: 'Hybrid-EMOM',
    description: 'Jede volle Minute starten, Rest der Minute Pause.',
    split: { zeit: 60, kraft: 30, ausdauer: 10 }, weekly_category: 'hiit_hybrid', intensity_tier: 'moderate', patterns: ['squat', 'h_push', 'h_pull', 'core'],
    segments: [wu('Marschieren + Armkreisen', 30), w('12× vom Stuhl aufstehen, dann Pause', 60), w('8–10× Liegestütze, dann Pause', 60),
      w('30 s Step-Jacks, dann Pause', 60), w('10× Schneeengel in Bauchlage + 15 s Plank', 60), cd('Auslockern', 30)] },
  { id: 'cse_10', track: 'combo_str_wt', duration: 10, minTier: 'D', title: 'Hybrid-Sprint-Circuit',
    description: '2 Runden × 4 Stationen, 40/20.',
    split: { kraft: 45, fatburner: 45, core: 10 }, weekly_category: 'hiit_hybrid', intensity_tier: 'high', patterns: ['hinge', 'h_push', 'core'],
    segments: [wu('Step-Jacks + Hüft-/Schulterkreisen', 60),
      ...circuit(2, 40, 20, ['Kreuzheben mit Kurzhanteln', 'Liegestütze', 'Step-Jacks', 'Plank Shoulder Taps / W heben in Bauchlage']),
      cd('Brust + Atmung', 60)] },
  { id: 'cse_20', track: 'track_speed', duration: 20, minTier: 'D', title: 'EMOM-20 Hybrid-Basis',
    description: '3 Durchgänge × 5 Stationen, 40/20. Stuhl und Kurzhanteln.',
    split: { zeit: 60, kraft: 30, ausdauer: 10 }, weekly_category: 'hiit_hybrid', intensity_tier: 'high', patterns: ['squat', 'h_push', 'h_pull'],
    segments: [wu('Marschieren am Platz', 60), wu('Hüftkreisen & Walkouts', 60), wu('Schulterblatt-Liegestütz & Glute Bridge', 60),
      ...circuit(3, 40, 20, ['Aufstehen vom Stuhl', 'Liegestütze', 'Zügige Step-Jacks', 'Rudern mit Hanteln oder Flaschen', 'Walkout']),
      cd('Brust, Hüftbeuger, Atmung', 120)] },
  { id: 'cse_30', track: 'combo_str_end', duration: 30, minTier: 'C', title: 'Kraft zuerst + Cardio-Finisher',
    description: 'Kraftblock, dann 8 Intervalle. Mit 2 Kurzhanteln.',
    split: { kraft: 45, ausdauer: 45, core: 10 }, weekly_category: 'hiit_hybrid', intensity_tier: 'high', patterns: ['squat', 'hinge', 'h_push', 'h_pull', 'v_push', 'core'],
    segments: [wu('Lockeres Cardio', 120), wu('Mobility & Aufwärm-Durchgang', 120),
      ...circuit(2, 45, 25, ['Kreuzheben mit Kurzhanteln', 'Liegestütze', 'Türtuch-Rudern / Y-T-W in Bauchlage', 'Single-Leg Bridge', 'Pike Push-up', 'Dead Bug']),
      p(60, 'Wechsel'),
      ...rounds(8, [w('Fordernd: Rad, Step-Jacks oder zügiges Knieheben', 30), p(30, 'Locker')]),
      cd('Ausgehen + Dehnen', 180)] },
  { id: 'cse_40', track: 'combo_str_end', duration: 40, minTier: 'C', title: 'Hybrid-Engine: Kraft + Intervalle',
    description: '18 Min. Kraft, 12 Min. Intervalle (Rad/Ergometer bevorzugt).',
    split: { kraft: 45, ausdauer: 45, core: 10 }, weekly_category: 'hiit_hybrid', intensity_tier: 'high', patterns: ['squat', 'h_push', 'h_pull', 'hinge', 'v_push', 'core'],
    segments: [wu('Aufwärmen: Marschieren, Arm- und Hüftkreisen', 300),
      ...circuit(3, 40, 20, ['Aufstehen vom Stuhl', 'Liegestütz', 'Türtuch-Rudern / Y-T-W in Bauchlage', 'Kreuzheben mit Kurzhanteln', 'Pike Push-up', 'Plank / Anti-Rotation']),
      p(60, 'Wechsel'),
      ...rounds(6, [w('Hart (~85 % HFmax)', 60), p(60, 'Locker')]),
      cd('Ausgehen/Ausradeln + Dehnen', 240)] },

  { id: 'csw_05', track: 'combo_str_wt', duration: 5, title: 'Metabolic Kraft-Snack',
    description: '2 Runden flüssig ohne Pause.',
    split: { kraft: 45, fatburner: 45, core: 10 }, weekly_category: 'strength', intensity_tier: 'low', patterns: ['squat', 'hinge', 'h_push', 'h_pull'],
    segments: [wu('Hüft- & Schulterkreisen', 30),
      ...rounds(2, [w('Aufstehen vom Stuhl', 30), w('Glute Bridge', 30), w('Wand-/Knie-Liegestütze', 30), w('W in Bauchlage, Schulterblätter zusammen', 30)]),
      cd('Dehnung & Atmung', 30)] },
  { id: 'csw_10', track: 'track_core', duration: 10, title: 'Core & Haltung Recomp',
    description: 'Haltung, Gesäß, Core.',
    split: { core: 70, kraft: 20, yoga: 10 }, weekly_category: 'strength', intensity_tier: 'low', patterns: ['h_pull', 'hinge', 'core'],
    segments: [wu('Katze-Kuh + Armkreisen', 60),
      ...circuit(2, 40, 20, ['Bird Dog', 'Schneeengel in Bauchlage', 'Glute Bridge March', 'Dead Bug']),
      cd("Kindhaltung + tiefes Atmen", 60)] },
  { id: 'csw_20', track: 'combo_str_wt', duration: 20, title: 'Recomp-Zirkel: Große Muskeln',
    description: '3 Runden × 5 Übungen, 45/15. Stuhl und leichte Hanteln oder Flaschen.',
    split: { kraft: 45, fatburner: 45, core: 10 }, weekly_category: 'strength', intensity_tier: 'moderate', patterns: ['squat', 'h_push', 'hinge', 'h_pull', 'core'],
    segments: [wu('Aufwärmen: Marschieren, Arm- und Hüftkreisen', 180),
      ...circuit(3, 45, 15, ['Aufstehen vom Stuhl', 'Wand-/Knie-Liegestütz', 'Glute Bridge', 'Rudern mit Hanteln oder Flaschen', 'Dead Bug'], 'Wechsel'),
      cd('Ganzkörper-Dehnung', 120)] },
  { id: 'csw_30', track: 'combo_str_wt', duration: 30, minTier: 'D', title: 'Strength-First Recomp (Supersätze)',
    description: 'Supersätze mit aktiven Geh-Pausen.',
    split: { kraft: 45, fatburner: 45, core: 10 }, weekly_category: 'strength', intensity_tier: 'moderate', patterns: ['squat', 'hinge', 'h_push', 'h_pull', 'v_push', 'core'],
    segments: [wu('Aufwärmen: Marschieren, Arm- und Hüftkreisen', 240),
      ...rounds(3, [w('Aufstehen vom Stuhl', 40), p(15), w('Kreuzheben mit Kurzhanteln', 40), p(45, 'Gehen am Platz')]),
      ...rounds(3, [w('Liegestütze', 40), p(15), w('Rudern mit Hanteln oder Flaschen', 40), p(45, 'Gehen am Platz')]),
      p(60, 'Wechsel'),
      ...circuit(2, 45, 15, ['Schulterdrücken mit Hanteln oder Flaschen', 'Seitliches Beinheben links', 'Seitliches Beinheben rechts', 'Dead Bug']),
      cd('Dehnen', 180)] },
  { id: 'csw_40', track: 'combo_str_wt', duration: 40, minTier: 'D', title: 'Ganzkörper-Recomp + Zone-2-Abschluss',
    description: 'Kraftblock, dann 12 Min. Zone 2.',
    split: { kraft: 45, fatburner: 45, ausdauer: 10 }, weekly_category: 'strength', intensity_tier: 'moderate', patterns: ['squat', 'h_push', 'h_pull', 'hinge', 'v_push', 'core'],
    segments: [wu('Aufwärmen: Marschieren, Arm- und Hüftkreisen', 240),
      ...circuit(1, 45, 45, ['Aufstehen vom Stuhl', 'Liegestütz', 'Rudern mit Hanteln oder Flaschen', 'Kreuzheben mit Kurzhanteln', 'Schulterdrücken mit Hanteln oder Flaschen', 'Dead Bug']),
      w('Aktives Gehen', 120),
      ...circuit(1, 45, 45, ['Aufstehen vom Stuhl', 'Liegestütz', 'Rudern mit Hanteln oder Flaschen', 'Kreuzheben mit Kurzhanteln', 'Schulterdrücken mit Hanteln oder Flaschen', 'Dead Bug']),
      w('Zügiges Gehen / Walking-Pad / Rad (Gesprächstempo)', 720),
      cd('Brust, Hüfte, Oberschenkel + Atmung', 240)] },

  { id: 'cew_05', track: 'combo_out_dnc', duration: 5, title: 'Tempo-Walk-Snack',
    description: 'Low-Impact-Pulsimpuls.',
    split: { outdoor: 50, tanzen: 40, fatburner: 10 }, weekly_category: 'zone2', intensity_tier: 'low', patterns: [],
    segments: [wu('Lockeres Gehen + Schultern lockern', 30),
      ...rounds(4, [w('Sehr zügiges Gehen', 45), p(15, 'Lockeres Gehen')]), cd('Auslockern', 30)] },
  { id: 'cew_10', track: 'track_weightloss', duration: 10, title: 'Low-Impact Pulse-Flow',
    description: 'Gelenkschonend, wohnungstauglich.',
    split: { fatburner: 65, ausdauer: 35 }, weekly_category: 'zone2', intensity_tier: 'low', patterns: [],
    segments: [wu('Marschieren + Armkreisen', 60),
      ...circuit(2, 45, 15, ['Step-Jacks', 'Knieheben im Marsch', 'Wadenheben im Stand', 'Step-Touch'], 'Lockeres Gehen'),
      cd('Waden-/Hüftdehnung', 60)] },
  { id: 'cew_20', track: 'combo_out_end', duration: 20, title: 'Fat-Burn Tempo-Wechsel',
    description: 'Zone 2 mit kurzen Zone-3-Abschnitten.',
    split: { outdoor: 45, ausdauer: 45, fatburner: 10 }, weekly_category: 'zone2', intensity_tier: 'moderate', patterns: [],
    segments: [wu('Einwalken / leichtes Einradeln', 180),
      ...rounds(4, [w('Lockeres Gesprächstempo (Zone 2)', 150), w('Zügig, leicht außer Atem (Zone 3 / Steigung)', 60)]),
      cd('Ausgehen + Dehnung', 180)] },
  { id: 'cew_30', track: 'track_outdoor', duration: 30, minTier: 'D', title: 'Micro-HIIT + Zone 2',
    description: 'Verbrauch ohne Appetit-Spitze.',
    split: { outdoor: 60, ausdauer: 20, fatburner: 20 }, weekly_category: 'zone2', intensity_tier: 'moderate', patterns: [],
    segments: [wu('Einwalken / Einradeln', 240), w('Zone 2 (60–70 % HFmax)', 960),
      ...rounds(6, [w('Deutlich zügig / hart', 20), p(40, 'Ganz locker')]), cd('Ausgehen + kurzes Dehnen', 240)] },
  { id: 'cew_40', track: 'track_outdoor', duration: 40, title: 'Ausdauer-Shape Deluxe: Zone 2 + Core',
    description: '24 Min. Zone 2, dann Core-Finish.',
    split: { outdoor: 65, core: 25, fatburner: 10 }, weekly_category: 'zone2', intensity_tier: 'low', patterns: ['core', 'hinge'],
    segments: [wu('Einwalken / Einradeln', 240), w('Zone-2-Ausdauer (zügiges Gehen oder Rad)', 1440),
      ...circuit(2, 40, 20, ['Dead Bug', 'Side Plank links', 'Side Plank rechts', 'Glute Bridge']),
      cd('Hüftbeuger, Beinrückseite, Brustöffner', 240)] },

  // ---------------- Training auf Zeit: Zahl schaffen, bevor der Countdown abläuft
  { id: 'zeit_10', track: 'track_speed', duration: 10, title: 'Gegen die Uhr: kurz',
    description: 'Schaffst du die Zahl, bevor die 40 Sekunden um sind? Wenn ja, ist der Rest Pause.',
    split: { zeit: 70, kraft: 20, ausdauer: 10 }, weekly_category: 'hiit_hybrid', intensity_tier: 'moderate', patterns: ['squat', 'h_push'],
    segments: [wu('Marschieren am Platz', 60),
      ...circuit(2, 40, 20, ['10× Aufstehen vom Stuhl', '10× Wand-/Knie-Liegestütz', '24× Step-Jacks', '40× Knieheben im Marsch']), cd('Dehnung & Atmung', 60)] },
  { id: 'zeit_15', track: 'track_speed', duration: 15, title: 'Runden sammeln',
    description: 'Zweimal 5 Minuten so viele Runden wie möglich. Merk dir die Zahl und schlag sie beim nächsten Mal.',
    split: { zeit: 65, kraft: 20, core: 15 }, weekly_category: 'hiit_hybrid', intensity_tier: 'moderate', patterns: ['squat', 'h_push', 'core'],
    segments: [wu('Marschieren am Platz', 120), w('Runden: 5× Aufstehen vom Stuhl, 5× Wand-Liegestütz, 10× Step-Jacks', 300), p(120, 'Pause, Wechsel auf die Matte'),
      w('Runden: 5× Glute Bridge, 5× Bird Dog je Seite, 5× Dead Bug je Seite', 300), cd('Dehnung & Atmung', 60)] },
  { id: 'zeit_20', track: 'track_speed', duration: 20, title: 'Gegen die Uhr: lang',
    description: '4 Runden mit festen Zahlen. Hanteln oder Flaschen bereitlegen.',
    split: { zeit: 70, kraft: 20, ausdauer: 10 }, weekly_category: 'hiit_hybrid', intensity_tier: 'moderate', patterns: ['squat', 'h_pull', 'h_push'],
    segments: [wu('Marschieren am Platz', 60), wu('Hüft- & Schulterkreisen', 60),
      ...circuit(4, 40, 20, ['10× Aufstehen vom Stuhl', '12× Rudern mit Hanteln oder Flaschen', '10× Wand-/Knie-Liegestütz', '24× Step-Jacks']),
      cd('Brust & Schultern dehnen', 60), cd('Dehnung & Atmung', 60)] },

  // ---------------- Ausdauer ohne Zeitlimit: Stoppuhr, Pausen nach Bedarf
  { id: 'ausd_10', track: 'track_endurance', duration: 10, title: '100 Wiederholungen',
    description: 'Fünfmal 20, ohne Zeitlimit. Pausen machst du, wann du willst. Es zählt nur, dass du fertig wirst.',
    split: { ausdauer: 70, kraft: 30 }, weekly_category: 'hiit_hybrid', intensity_tier: 'moderate', patterns: ['squat', 'h_push', 'hinge'],
    segments: [wu('Marschieren am Platz', 60), free('20× Aufstehen vom Stuhl', 110), free('20× Step-Jacks', 70), free('20× Wand-/Knie-Liegestütz', 110),
      free('20× Knieheben im Marsch', 80), free('20× Glute Bridge', 110), cd('Dehnung & Atmung', 60)] },
  { id: 'ausd_20', track: 'track_endurance', duration: 20, title: '200 Wiederholungen',
    description: 'Zwei Runden mit je 100, ohne Zeitlimit. Die Stoppuhr läuft mit, wenn du dich vergleichen willst.',
    split: { ausdauer: 70, kraft: 30 }, weekly_category: 'hiit_hybrid', intensity_tier: 'moderate', patterns: ['squat', 'h_push', 'hinge'],
    segments: [wu('Marschieren am Platz', 60), wu('Hüft- & Schulterkreisen', 60),
      ...rounds(2, [free('20× Aufstehen vom Stuhl', 110), free('20× Step-Jacks', 70), free('20× Wand-/Knie-Liegestütz', 110), free('20× Knieheben im Marsch', 80), free('20× Glute Bridge', 110)]),
      cd('Beinrückseite dehnen', 60), cd('Dehnung & Atmung', 60)] },

  // ---------------- Gerätetraining
  { id: 'ger_10', track: 'combo_str_end', duration: 10, title: 'Hantel-Grundlagen',
    description: '2 Runden mit 4 Übungen. 2 Kurzhanteln, für die Schultern gern leichtere Flaschen.',
    split: { kraft: 45, ausdauer: 45, core: 10 }, weekly_category: 'strength', intensity_tier: 'moderate', patterns: ['hinge', 'h_pull', 'v_push'],
    segments: [wu('Hüft- & Schulterkreisen', 60),
      ...circuit(2, 40, 20, ['Kreuzheben mit Kurzhanteln', 'Rudern mit Hanteln oder Flaschen', 'Schulterdrücken mit Hanteln oder Flaschen', 'Glute Bridge']), cd('Dehnung & Atmung', 60)] },
  { id: 'ger_20', track: 'combo_str_end', duration: 20, title: 'Hantel-Zirkel',
    description: '3 Runden mit 5 Übungen. 2 Kurzhanteln und ein Stuhl.',
    split: { kraft: 45, ausdauer: 45, core: 10 }, weekly_category: 'strength', intensity_tier: 'moderate', patterns: ['hinge', 'h_pull', 'v_push', 'squat'],
    segments: [wu('Marschieren am Platz', 120), wu('Hüft- & Schulterkreisen', 60),
      ...circuit(3, 40, 20, ['Kreuzheben mit Kurzhanteln', 'Rudern mit Hanteln oder Flaschen', 'Aufstehen vom Stuhl', 'Schulterdrücken mit Hanteln oder Flaschen', 'Step-Jacks']),
      cd('Brust & Schultern dehnen', 60), cd('Beinrückseite dehnen', 60)] },

  // ---------------- Springseil ohne Sprünge
  { id: 'seil_05', track: 'combo_spd_wt', duration: 5, title: 'Seil-Rhythmus: Snack',
    description: 'Das Seil schwingt neben dir, die Füße marschieren. Keine Sprünge.',
    split: { zeit: 45, fatburner: 45, ausdauer: 10 }, weekly_category: 'hiit_hybrid', intensity_tier: 'low', patterns: [],
    segments: [wu('Marschieren am Platz', 60), ...circuit(1, 40, 20, ['Seil schwingen rechts, dabei marschieren', 'Seil schwingen links, dabei marschieren', 'Seil im Wechsel, dabei Step-Touch']), cd('Auslockern', 60)] },
  { id: 'seil_10', track: 'combo_spd_wt', duration: 10, title: 'Seil-Rhythmus: Intervalle',
    description: '8 Intervalle mit seitlich geschwungenem Seil. Keine Sprünge.',
    split: { zeit: 45, fatburner: 45, ausdauer: 10 }, weekly_category: 'hiit_hybrid', intensity_tier: 'moderate', patterns: [],
    segments: [wu('Marschieren am Platz', 60), ...circuit(2, 40, 20, ['Seil schwingen rechts, dabei marschieren', 'Seil schwingen links, dabei marschieren', 'Seil im Wechsel, dabei Step-Touch', 'Step-Jacks']), cd('Auslockern', 60)] },
  { id: 'seil_15', track: 'combo_spd_wt', duration: 15, title: 'Seil-Rhythmus: lang',
    description: '12 Intervalle mit seitlich geschwungenem Seil. Keine Sprünge.',
    split: { zeit: 45, fatburner: 45, ausdauer: 10 }, weekly_category: 'hiit_hybrid', intensity_tier: 'moderate', patterns: [],
    segments: [wu('Marschieren am Platz', 90), ...circuit(3, 40, 20, ['Seil schwingen rechts, dabei marschieren', 'Seil schwingen links, dabei marschieren', 'Seil im Wechsel, dabei Step-Touch', 'Zügiges Knieheben']), cd('Auslockern', 90)] },

  // ---------------- Tabata: 8 Intervalle mit 20 Sekunden Arbeit und 10 Sekunden Pause
  { id: 'tab_05', track: 'combo_wt_core', duration: 5, title: 'Tabata: ein Block',
    description: '8 × 20 Sekunden Tempo, 10 Sekunden Pause. Alles im Stehen, keine Sprünge.',
    split: { fatburner: 45, core: 45, zeit: 10 }, weekly_category: 'hiit_hybrid', intensity_tier: 'moderate', patterns: ['core'],
    segments: [wu('Marschieren am Platz', 30), ...circuit(4, 20, 10, ['Zügiges Knieheben', 'Knie zum Ellbogen im Stehen']), cd('Auslockern', 30)] },
  { id: 'tab_10', track: 'combo_wt_core', duration: 10, title: 'Tabata: Stehen und Matte',
    description: 'Ein Block im Stehen, ein Block auf der Matte.',
    split: { fatburner: 45, core: 45, zeit: 10 }, weekly_category: 'hiit_hybrid', intensity_tier: 'moderate', patterns: ['core', 'hinge'],
    segments: [wu('Marschieren am Platz', 30), ...circuit(4, 20, 10, ['Zügige Step-Jacks', 'Knie zum Ellbogen im Stehen']), p(30, 'Wechsel auf die Matte'),
      ...circuit(4, 20, 10, ['Dead Bug', 'Glute Bridge']), cd('Dehnung & Atmung', 60)] },
  { id: 'tab_15', track: 'combo_wt_core', duration: 15, title: 'Tabata: drei Blöcke',
    description: 'Zwei Blöcke im Stehen, einer auf der Matte.',
    split: { fatburner: 45, core: 45, zeit: 10 }, weekly_category: 'hiit_hybrid', intensity_tier: 'high', patterns: ['core', 'hinge'],
    segments: [wu('Marschieren am Platz', 60), ...circuit(4, 20, 10, ['Zügiges Knieheben', 'Zügige Step-Jacks']), p(30, 'Durchatmen'),
      ...circuit(4, 20, 10, ['Knie zum Ellbogen im Stehen', 'Step-Touch']), p(30, 'Wechsel auf die Matte'),
      ...circuit(4, 20, 10, ['Dead Bug', 'Bird Dog']), cd('Dehnung & Atmung', 60)] },

  // ---------------- Wandern
  { id: 'wan_20', track: 'combo_out_end', duration: 20, title: 'Bergauf in Etappen',
    description: '6 × 1 Minute bergauf, dazwischen locker zurück. Ohne Hügel: Tempo statt Steigung.',
    split: { outdoor: 45, ausdauer: 45, fatburner: 10 }, weekly_category: 'zone2', intensity_tier: 'moderate', patterns: [],
    segments: [wu('Zügiges Gehen', 240), ...rounds(6, [w('Zügig bergauf gehen', 60), p(60, 'Locker zurück')]), cd('Ausgehen + Waden-/Oberschenkeldehnung', 240)] },
  { id: 'wan_40', track: 'combo_out_end', duration: 40, title: 'Kleine Wanderung',
    description: 'Eine Runde im Wald oder Park, gern mit Steigung. Dein Tempo.',
    split: { outdoor: 45, ausdauer: 45, fatburner: 10 }, weekly_category: 'zone2', intensity_tier: 'low', patterns: [],
    segments: [wu('Zügiges Gehen', 300), w('Wandern im eigenen Tempo', 1800), cd('Ausgehen + Waden-/Oberschenkeldehnung', 300)] },

  // ---------------- Bodenübungen
  { id: 'boden_05', track: 'combo_yog_core', duration: 5, title: 'Bodenfluss: kurz',
    description: 'Fünf Bewegungen ohne Pause. Kissen unter die Knie legen.',
    split: { yoga: 45, core: 45, kraft: 10 }, weekly_category: 'mobility', intensity_tier: 'low', patterns: ['core'],
    segments: [wu('Katze-Kuh', 60), w('Bird Dog', 60), w('Thread the Needle', 60), w('Glute Bridge', 60), cd('Kindhaltung', 60)] },
  { id: 'boden_10', track: 'combo_yog_core', duration: 10, title: 'Bodenfluss: zwei Runden',
    description: 'Langsam von einer Bewegung in die nächste. Kissen unter die Knie legen.',
    split: { yoga: 45, core: 45, kraft: 10 }, weekly_category: 'mobility', intensity_tier: 'low', patterns: ['core'],
    segments: [wu('Katze-Kuh', 60), ...rounds(2, [w('Bird Dog', 60), w('Thread the Needle', 60), w('Dead Bug', 60), w('Schneeengel in Bauchlage', 60)]), cd('Kindhaltung', 60)] },
  { id: 'boden_20', track: 'combo_yog_core', duration: 20, title: 'Bodenfluss: lang',
    description: 'Drei Runden auf der Matte, ruhig und ohne Schwung. Kissen unter die Knie legen.',
    split: { yoga: 45, core: 45, kraft: 10 }, weekly_category: 'mobility', intensity_tier: 'moderate', patterns: ['core', 'hinge'],
    segments: [wu('Katze-Kuh', 120), ...rounds(3, [w('Bird Dog', 60), w('Thread the Needle', 60), w('Dead Bug', 60), w('Glute Bridge March', 60), w('Schneeengel in Bauchlage', 60)]),
      p(60, 'Kurz liegen bleiben'), cd('Kindhaltung', 120)] },

  // ---------------- Atmung
  { id: 'atem_05', track: 'combo_yog_end', duration: 5, effort: 0.7, title: 'Fünf Minuten Atmen',
    description: 'Hinsetzen, Schultern lösen, ruhig atmen. Geht auch im Bett.',
    split: { yoga: 60, ausdauer: 40 }, weekly_category: 'mobility', intensity_tier: 'low', patterns: [],
    segments: [wu('Schulterkreisen', 60), w('4-4-6-Atmung', 180), cd('Bauchatmung', 60)] },
]

export interface DailyDef { id: string; kind: 'exercise' | 'goal'; title: string; fallback?: string; check: string; target?: number; split: Split }
export const DAILIES: DailyDef[] = [
  { id: 'daily_ex_01', kind: 'exercise', title: '20× Step-Jacks (Hampelmann ohne Sprung)', fallback: '1 Min. auf der Stelle marschieren', check: 'manual', split: { fatburner: 50, ausdauer: 50 } },
  { id: 'daily_ex_02', kind: 'exercise', title: '12× vom Stuhl aufstehen und hinsetzen', fallback: 'Mit den Händen abstützen', check: 'manual', split: { kraft: 80, zeit: 20 } },
  { id: 'daily_ex_03', kind: 'exercise', title: '10× Liegestütze', fallback: 'Wand, Tisch oder Knie', check: 'manual', split: { kraft: 80, core: 20 } },
  { id: 'daily_ex_04', kind: 'exercise', title: '30 Sek. Plank', fallback: 'Auf den Knien', check: 'manual', split: { core: 80, kraft: 20 } },
  { id: 'daily_ex_05', kind: 'exercise', title: '15× Glute Bridge (oben 2 Sek. halten)', check: 'manual', split: { kraft: 70, core: 30 } },
  { id: 'daily_ex_06', kind: 'exercise', title: '12× Schneeengel in Bauchlage (langsam)', check: 'manual', split: { core: 70, kraft: 30 } },
  { id: 'daily_ex_07', kind: 'exercise', title: '10× Katze-Kuh (ruhiges Tempo)', check: 'manual', split: { yoga: 80, core: 20 } },
  { id: 'daily_ex_08', kind: 'exercise', title: '20× abwechselnd Knieheben im Stand (zügig)', check: 'manual', split: { zeit: 50, ausdauer: 50 } },
  { id: 'daily_goal_01', kind: 'goal', title: '5.000 Schritte erreichen', check: 'steps', target: 5000, split: { outdoor: 80, fatburner: 20 } },
  { id: 'daily_goal_02', kind: 'goal', title: '7.500 Schritte erreichen', check: 'steps', target: 7500, split: { outdoor: 80, fatburner: 20 } },
  { id: 'daily_goal_03', kind: 'goal', title: 'Alle Mahlzeiten des Tages im Kalorientagebuch erfasst', check: 'calorie_log', split: { fatburner: 100 } },
  { id: 'daily_goal_04', kind: 'goal', title: '10 Minuten am Stück spazieren gehen', check: 'manual', split: { outdoor: 100 } },
  { id: 'daily_goal_05', kind: 'goal', title: 'Kalorienziel eingehalten', check: 'deficit', split: { fatburner: 100 } },
  { id: 'daily_goal_06', kind: 'goal', title: '2 Liter Wasser getrunken', check: 'manual', split: { fatburner: 100 } },
  { id: 'daily_goal_07', kind: 'goal', title: '30 aktive Bewegungsminuten', check: 'active_minutes', target: 30, split: { ausdauer: 60, outdoor: 20, tanzen: 20 } },
  { id: 'daily_goal_08', kind: 'goal', title: '5 Minuten dehnen', check: 'manual', split: { yoga: 100 } },
]

/** Aufträge: annehmen und im Zeitraum erfüllen. {kcal} = Kalorienziel, das der GM einträgt. */
export interface MissionDef {
  id: string; category: 'kcal' | 'training'; kind: 'kcal_streak' | 'kcal_days' | 'training_count' | 'training_minutes'
  title: string; description: string; target: number; days: number; points: number; xp: number; split: Split
}
export const MISSIONS: MissionDef[] = [
  { id: 'kcal_streak_3', category: 'kcal', kind: 'kcal_streak', title: '3 Tage in Folge unter {kcal} kcal', description: 'Der Einstieg. Alles eintragen und unter der Grenze bleiben.', target: 3, days: 7, points: 75, xp: 120, split: { fatburner: 100 } },
  { id: 'kcal_streak_5', category: 'kcal', kind: 'kcal_streak', title: '5 Tage in Folge unter {kcal} kcal', description: 'Eine ganze Arbeitswoche durchhalten.', target: 5, days: 10, points: 140, xp: 220, split: { fatburner: 100 } },
  { id: 'kcal_streak_7', category: 'kcal', kind: 'kcal_streak', title: '7 Tage in Folge unter {kcal} kcal', description: 'Eine komplette Woche inklusive Wochenende.', target: 7, days: 14, points: 220, xp: 340, split: { fatburner: 100 } },
  { id: 'kcal_days_10', category: 'kcal', kind: 'kcal_days', title: '10 von 14 Tagen unter {kcal} kcal', description: 'Ausrutscher sind erlaubt. Es zählt, was nach zwei Wochen übrig ist.', target: 10, days: 14, points: 300, xp: 450, split: { fatburner: 100 } },
  { id: 'training_3', category: 'training', kind: 'training_count', title: '3 Trainings in 7 Tagen', description: 'Egal welche und wie lang.', target: 3, days: 7, points: 60, xp: 100, split: EVEN_SPLIT },
  { id: 'training_90', category: 'training', kind: 'training_minutes', title: '90 Trainingsminuten in 7 Tagen', description: 'Frei aufteilbar, zum Beispiel 3 × 30 Minuten.', target: 90, days: 7, points: 100, xp: 160, split: EVEN_SPLIT },
  { id: 'training_150', category: 'training', kind: 'training_minutes', title: '150 Trainingsminuten in 7 Tagen', description: 'Das Wochenziel der Weltgesundheitsorganisation.', target: 150, days: 7, points: 180, xp: 280, split: EVEN_SPLIT },
]

// element = Angriffselement (bestimmt fangbare Pokémon), partnerDex = Startpartner im Team-Slot.
// unlockLevel = nötiges Level in beiden Startbereichen, null = Standard aus app_config.combo_unlock_level
export interface TrackDef { id: string; element: string; partnerDex: number; category: 'base' | 'combo'; requires: (keyof typeof AREAS)[]; unlockLevel: number | null }
const base = (id: string, element: string, partnerDex: number): TrackDef => ({ id, element, partnerDex, category: 'base', requires: [], unlockLevel: null })
const combo = (id: string, element: string, partnerDex: number, requires: TrackDef['requires'], unlockLevel: number | null = null): TrackDef =>
  ({ id, element, partnerDex, category: 'combo', requires, unlockLevel })
export const TRACKS: TrackDef[] = [
  base('track_strength', 'dark', 197),
  base('track_core', 'ice', 471),
  base('track_weightloss', 'fire', 136),
  base('track_endurance', 'water', 134),
  base('track_speed', 'electric', 135),
  base('track_outdoor', 'grass', 470),
  base('track_yoga', 'psychic', 196),
  base('track_dance', 'fairy', 700),
  combo('combo_str_spd', 'fighting', 66, ['kraft', 'zeit']), // Oberkörper und Boxen
  combo('combo_str_core', 'ground', 27, ['kraft', 'core']), // Beine und Po
  combo('combo_str_end', 'steel', 878, ['kraft', 'ausdauer']), // Gerätetraining
  combo('combo_str_wt', 'dragon', 885, ['kraft', 'fatburner'], 6), // Ganzkörper-Challenge
  combo('combo_spd_wt', 'flying', 821, ['zeit', 'fatburner']), // Springseil
  combo('combo_wt_core', 'poison', 109, ['fatburner', 'core']), // Tabata
  combo('combo_out_end', 'rock', 524, ['outdoor', 'ausdauer']), // Wandern
  combo('combo_yog_core', 'bug', 10, ['yoga', 'core']), // Bodenübungen
  combo('combo_yog_end', 'ghost', 355, ['yoga', 'ausdauer']), // Atmung und Meditation
  combo('combo_out_dnc', 'normal', 133, ['outdoor', 'tanzen']), // Alltagsbewegung
]

const MIN_LEVEL = { E: 1, D: 3, C: 6, B: 10, A: 15, S: 20 }
const REWARD = { E: 250, D: 400, C: 550, B: 700, A: 850, S: 1000 }
type T = keyof typeof MIN_LEVEL
export interface TierDef { track: string; tier: T; order: number; title: string; description: string; metric: 'manual' | 'weight_avg_7d'; minLevel: number; reward: number }
const tier = (track: string, t: T, order: number, title: string, description: string, metric: TierDef['metric'] = 'manual'): TierDef =>
  ({ track, tier: t, order, title, description, metric, minLevel: MIN_LEVEL[t], reward: REWARD[t] })

export const TIERS: TierDef[] = [
  tier('track_strength', 'E', 1, 'Erste Prüfung', '5 Wand- oder Tisch-Liegestütze + 10× vom Stuhl aufstehen + 15 Sek. Plank (Knie dürfen am Boden sein)'),
  tier('track_strength', 'D', 2, 'Zweite Prüfung', '10 Knieliegestütze + 15× Glute Bridge + 30 Sek. Plank'),
  tier('track_strength', 'C', 3, 'Dritte Prüfung', '5 saubere Standard-Liegestütze + 45 Sek. Plank'),
  tier('track_strength', 'B', 4, 'Vierte Prüfung', '15 saubere Standard-Liegestütze + 60 Sek. Plank (oder 30 Sek. Dead Hang)'),
  tier('track_strength', 'A', 5, 'Fünfte Prüfung', '1 sauberer Klimmzug + 20 Liegestütze + 2 Min. Plank'),
  tier('track_strength', 'S', 6, 'Finale Prüfung', '5+ saubere Klimmzüge am Stück + 3 Min. Plank'),
  tier('track_core', 'E', 1, 'Erste Prüfung', '20 Sek. Plank auf den Knien + 8× Dead Bug je Seite'),
  tier('track_core', 'D', 2, 'Zweite Prüfung', '40 Sek. Plank auf den Knien + 10× Bird Dog je Seite'),
  tier('track_core', 'C', 3, 'Dritte Prüfung', '45 Sek. Plank + 20 Sek. Side Plank je Seite'),
  tier('track_core', 'B', 4, 'Vierte Prüfung', '75 Sek. Plank + 30 Sek. Side Plank je Seite'),
  tier('track_core', 'A', 5, 'Fünfte Prüfung', '2 Min. Plank + 45 Sek. Side Plank je Seite'),
  tier('track_core', 'S', 6, 'Finale Prüfung', '3 Min. Plank + 60 Sek. Side Plank je Seite'),
  tier('track_endurance', 'E', 1, 'Erste Prüfung', '10 Min. Cardio ohne Pause (Marschieren, Step-Touch oder Heimtrainer)'),
  tier('track_endurance', 'D', 2, 'Zweite Prüfung', '20 Min. Cardio ohne Pause'),
  tier('track_endurance', 'C', 3, 'Dritte Prüfung', '30 Min. Cardio ohne Pause'),
  tier('track_endurance', 'B', 4, 'Vierte Prüfung', '45 Min. Cardio ohne Pause'),
  tier('track_endurance', 'A', 5, 'Fünfte Prüfung', '60 Min. Cardio ohne Pause'),
  tier('track_endurance', 'S', 6, 'Finale Prüfung', '90 Min. Cardio ohne Pause'),
  tier('track_speed', 'E', 1, 'Erste Prüfung', 'Je 60 Sek.: 12× Aufstehen vom Stuhl, dann 30× Step-Jacks'),
  tier('track_speed', 'D', 2, 'Zweite Prüfung', 'Je 60 Sek.: 16× Aufstehen vom Stuhl, dann 12× Knieliegestütze'),
  tier('track_speed', 'C', 3, 'Dritte Prüfung', 'Je 60 Sek.: 20× Aufstehen vom Stuhl, dann 18× Knieliegestütze'),
  tier('track_speed', 'B', 4, 'Vierte Prüfung', 'Je 60 Sek.: 45× Step-Jacks, dann 12× Liegestütze'),
  tier('track_speed', 'A', 5, 'Fünfte Prüfung', 'Je 60 Sek.: 50× Step-Jacks, dann 20× Liegestütze'),
  tier('track_speed', 'S', 6, 'Finale Prüfung', 'Je 60 Sek.: 55× Step-Jacks, dann 30× Liegestütze'),
  tier('track_outdoor', 'E', 1, 'Erste Prüfung', '20 Min. zügig gehen'),
  tier('track_outdoor', 'D', 2, 'Zweite Prüfung', '30 Min. zügig gehen am Stück oder 8 km Rad fahren'),
  tier('track_outdoor', 'C', 3, 'Dritte Prüfung', '5 km joggen, 8 km gehen oder 20 km Rad fahren'),
  tier('track_outdoor', 'B', 4, 'Vierte Prüfung', '10 km joggen, 15 km gehen oder 40 km Rad fahren'),
  tier('track_outdoor', 'A', 5, 'Fünfte Prüfung', 'Halbmarathon zu Fuß (Gehen erlaubt) oder 60 km Rad fahren'),
  tier('track_outdoor', 'S', 6, 'Finale Prüfung', 'Marathon zu Fuß (Gehen erlaubt) oder 100 km Rad fahren'),
  tier('track_yoga', 'E', 1, 'Erste Prüfung', '10 Min. Yoga am Stück + 5 Atemzüge auf einem Bein je Seite (Hand an der Wand erlaubt)'),
  tier('track_yoga', 'D', 2, 'Zweite Prüfung', '20 Min. Yoga am Stück + 15 Sek. freihändig auf einem Bein je Seite'),
  tier('track_yoga', 'C', 3, 'Dritte Prüfung', '30 Min. Yoga am Stück + 30 Sek. auf einem Bein je Seite'),
  tier('track_yoga', 'B', 4, 'Vierte Prüfung', '45 Min. Yoga am Stück + 45 Sek. auf einem Bein je Seite'),
  tier('track_yoga', 'A', 5, 'Fünfte Prüfung', '7 Tage in Folge mindestens 10 Min. Yoga'),
  tier('track_yoga', 'S', 6, 'Finale Prüfung', '30 Tage in Folge mindestens 10 Min. Yoga'),
  tier('track_dance', 'E', 1, 'Erste Prüfung', '10 Min. durchtanzen oder 1 Min. Hula-Hoop ohne Absetzen'),
  tier('track_dance', 'D', 2, 'Zweite Prüfung', '20 Min. durchtanzen oder 3 Min. Hula-Hoop ohne Absetzen'),
  tier('track_dance', 'C', 3, 'Dritte Prüfung', '30 Min. durchtanzen oder 5 Min. Hula-Hoop ohne Absetzen'),
  tier('track_dance', 'B', 4, 'Vierte Prüfung', '45 Min. durchtanzen oder 10 Min. Hula-Hoop ohne Absetzen'),
  tier('track_dance', 'A', 5, 'Fünfte Prüfung', '60 Min. durchtanzen oder 20 Min. Hula-Hoop ohne Absetzen'),
  tier('track_dance', 'S', 6, 'Finale Prüfung', 'Eine eigene Choreografie von 3 Min. vorführen'),
  tier('track_weightloss', 'E', 1, 'Erste Prüfung', 'Startgewicht eingetragen + 3 Tage in Folge Kalorien erfasst'),
  tier('track_weightloss', 'D', 2, 'Zweite Prüfung', '20 % des Zielwegs im 7-Tage-Schnitt + 7 erfasste Tage', 'weight_avg_7d'),
  tier('track_weightloss', 'C', 3, 'Dritte Prüfung', '40 % des Zielwegs im 7-Tage-Schnitt + 10 Tage im Kalorienziel', 'weight_avg_7d'),
  tier('track_weightloss', 'B', 4, 'Vierte Prüfung', '60 % des Zielwegs im 7-Tage-Schnitt + 14 Tage Serie', 'weight_avg_7d'),
  tier('track_weightloss', 'A', 5, 'Fünfte Prüfung', '80 % des Zielwegs im 7-Tage-Schnitt', 'weight_avg_7d'),
  tier('track_weightloss', 'S', 6, 'Finale Prüfung', 'Zielgewicht im 7-Tage-Schnitt', 'weight_avg_7d'),
]

export const SHOP = [
  { type: 'system_item', title: 'Schutz-Item (1 Tag Serien-Schutz)', description: 'Wird automatisch eingesetzt, wenn die Daily an einem Tag fehlt.', manual_price: 150, system_key: 'streak_freeze', sort: 1 },
  { type: 'meal', title: 'Rotes Linsencurry mit Basmatireis', description: 'Beispielgericht, im Admin anpassen.', calories: 650, prep: 30, sort: 10 },
  { type: 'meal', title: 'Knusprige Tofu-Erdnuss-Bowl', description: 'Beispielgericht, im Admin anpassen.', calories: 720, prep: 25, sort: 11 },
  { type: 'meal', title: 'Cremiges Pilzrisotto', description: 'Beispielgericht, im Admin anpassen.', calories: 600, prep: 40, sort: 12 },
  { type: 'meal', title: 'Würzige Gemüse-Lasagne', description: 'Beispielgericht, im Admin anpassen.', calories: 800, prep: 60, sort: 13 },
  { type: 'meal', title: 'Poke-Bowl mit Räuchertofu', description: 'Glasnudeln, Räuchertofu, Edamame, Kichererbsen, Avocado und knackiges Gemüse mit Erdnuss-Soja-Dressing. Ohne Öl.', calories: 730, prep: 20, ingredients: '50 g Glasnudeln (trocken), 50 g Räuchertofu, 40 g Edamame (ohne Schale), 40 g Kichererbsen (gegart), 1/2 Avocado, 1/3 Gurke, 1/2 Spitzpaprika, 1/2 Zwiebel, 1 großer EL Rotkohl, 1 EL Erdnussmus, 3 TL Sojasauce, kein Öl', sort: 14 },
  { type: 'reward', title: 'Rückenmassage (20 Min.)', description: 'Einlösbar nach Absprache.', manual_price: 300, sort: 20 },
] as const

export { splitJson }
