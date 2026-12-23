// Inhalte aus dem Quest- & Daily-Katalog (Dez. 2026). Wird per `npm run seed:gen` zu supabase/seed.sql.
export type SegmentKind = 'warmup' | 'work' | 'rest' | 'cooldown'
export interface Segment { label: string; seconds: number; kind: SegmentKind }

const wu = (label: string, seconds: number): Segment => ({ label, seconds, kind: 'warmup' })
const cd = (label: string, seconds: number): Segment => ({ label, seconds, kind: 'cooldown' })
const w = (label: string, seconds: number): Segment => ({ label, seconds, kind: 'work' })
const p = (seconds: number, label = 'Pause'): Segment => ({ label, seconds, kind: 'rest' })
const rounds = (n: number, items: Segment[]): Segment[] => Array.from({ length: n }, () => items).flat()
/** Stationen mit festem Arbeit/Pause-Verhältnis */
const circuit = (n: number, work: number, rest: number, names: string[], restLabel = 'Pause'): Segment[] =>
  rounds(n, names.flatMap((nm) => [w(nm, work), p(rest, restLabel)]))

type Split = [number, number, number] // Kraft / Ausdauer / Abnehmen
const splitJson = ([s, e, wt]: Split) => ({ track_strength: s, track_endurance: e, track_weightloss: wt })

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
  /** Ab diesem Rang im Bereich spielbar (Standard E). Bei Kombis zählt der niedrigere Rang der beiden Basis-Bereiche. */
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
  // ---------------- track_strength
  { id: 'str_05', track: 'track_strength', duration: 5, title: 'Kraft-Snack: Ganzkörper-Aktivierung',
    description: 'Beine, Brust und Po in 5 Minuten. Du brauchst nur einen stabilen Stuhl.',
    split: [70, 10, 20], weekly_category: 'strength', intensity_tier: 'low', patterns: ['squat', 'h_push', 'hinge'],
    segments: [wu('Armkreisen + Schulterblatt-Ziehen', 30),
      ...rounds(2, [w('Aufstehen vom Stuhl', 30), p(10, 'Wechsel'), w('Wand-/Knie-Liegestütze', 30), p(10, 'Wechsel'), w('Glute Bridge', 30), p(10, 'Wechsel')]),
      cd('Brustöffner & tiefes Atmen', 30)] },
  { id: 'str_10', track: 'track_strength', duration: 10, title: 'Rücken & Core Stabilisator',
    description: 'Zug-Muster und Core. Upgrade: Widerstandsband Pull-Apart.',
    split: [75, 10, 15], weekly_category: 'strength', intensity_tier: 'low', patterns: ['h_pull', 'v_pull', 'core'],
    segments: [wu('Katze-Kuh', 30), wu('Schulterkreisen', 30), wu('Schulterblatt-Liegestütz', 30),
      ...rounds(3, [w('Y-T-W in Bauchlage', 35), p(15), w('Schneeengel in Bauchlage', 35), p(15), w('Dead Bug', 35), p(15)]),
      cd("Kindhaltung", 30), cd('Brustdehnung', 30)] },
  { id: 'str_20', track: 'track_strength', duration: 20, title: 'Komplett-Kraft A: Alle Grundmuster',
    description: '3 Runden × 5 Übungen, 30 Sek. Arbeit, 30 Sek. Pause. Stuhl und leichte Hanteln oder Flaschen.',
    split: [70, 20, 10], weekly_category: 'strength', intensity_tier: 'low', patterns: ['squat', 'h_push', 'h_pull', 'hinge', 'core'],
    segments: [wu('Marschieren am Platz', 60), wu('Hüft- & Schulterkreisen', 60), wu('Wandgleiten mit den Armen', 60),
      ...circuit(3, 30, 30, ['Aufstehen vom Stuhl', 'Wand-/Knie-Liegestütz', 'Rudern mit Hanteln oder Flaschen', 'Glute Bridge', 'Dead Bug']),
      cd('Hüftbeuger links', 30), cd('Hüftbeuger rechts', 30), cd('Brust', 30), cd('Auslockern', 30)] },
  { id: 'str_30_e', track: 'track_strength', duration: 30, title: 'Grundkraft: Fundament',
    description: 'Ein Block im Stehen und Sitzen, ein Block auf der Matte. So viel Pause wie Arbeit.',
    split: [75, 10, 15], weekly_category: 'strength', intensity_tier: 'low', patterns: ['squat', 'h_push', 'h_pull', 'hinge', 'core'],
    segments: [wu('Marschieren am Platz', 90), wu('Hüft- & Schulterkreisen', 60), wu('Katze-Kuh', 90),
      ...circuit(3, 30, 30, ['Aufstehen vom Stuhl', 'Wand-/Knie-Liegestütz', 'Rudern mit Hanteln oder Flaschen', 'Beinstrecken im Sitzen']),
      p(60, 'Wechsel auf die Matte'),
      ...circuit(2, 30, 30, ['Glute Bridge', 'Dead Bug', 'Seitliches Beinheben links', 'Seitliches Beinheben rechts', 'Bird Dog']),
      cd('Brust & Schultern dehnen', 60), cd('Beinrückseite dehnen', 60), cd('Bauchatmung', 60)] },
  { id: 'str_40_e', track: 'track_strength', duration: 40, title: 'Grundkraft: Ganzkörper lang',
    description: 'Viel Übungszeit bei leichter Last. Technik geht vor Tempo.',
    split: [75, 10, 15], weekly_category: 'strength', intensity_tier: 'low', patterns: ['squat', 'h_push', 'h_pull', 'hinge', 'core'],
    segments: [wu('Marschieren am Platz', 120), wu('Hüft- & Schulterkreisen', 60), wu('Katze-Kuh', 60), wu('Wandgleiten mit den Armen', 60),
      ...circuit(3, 30, 30, ['Aufstehen vom Stuhl', 'Wand-/Knie-Liegestütz', 'Rudern mit Hanteln oder Flaschen', 'Beinstrecken im Sitzen', 'Wadenheben im Stand']),
      p(60, 'Wechsel auf die Matte'),
      ...circuit(2, 30, 30, ['Glute Bridge', 'Dead Bug', 'Seitliches Beinheben links', 'Seitliches Beinheben rechts', 'Bird Dog', 'Plank auf den Knien', 'Schneeengel in Bauchlage']),
      cd('Brust & Schultern dehnen', 90), cd('Beinrückseite dehnen', 90), cd('Bauchatmung', 120)] },
  { id: 'str_30', track: 'track_strength', duration: 30, minTier: 'D', title: 'Push/Pull + Untere Kette',
    description: 'Drei Blöcke: Po und Beinrückseite, Oberkörper, Core & Zug. Mit 2 Kurzhanteln.',
    split: [75, 15, 10], weekly_category: 'strength', intensity_tier: 'moderate', patterns: ['hinge', 'h_push', 'h_pull', 'v_push', 'core'],
    segments: [wu('Puls hochfahren', 60), wu('Schulter-Mobility', 60), wu('Hüftbeugen ohne Gewicht', 60), wu('10× Glute Bridge + 5× Wand-Liegestütze', 60),
      ...rounds(3, [w('Kreuzheben mit Kurzhanteln', 40), p(20), w('Single-Leg Glute Bridge', 40), p(20)]),
      p(60, 'Wechsel'),
      ...rounds(3, [w('Liegestütze', 45), p(15), w('Rudern mit Hanteln oder Flaschen', 45), p(15), w('Schulterdrücken mit Hanteln oder Flaschen', 40), p(20)]),
      p(60, 'Wechsel'),
      ...rounds(2, [w('Side Plank links', 40), p(20), w('Side Plank rechts', 40), p(20), w('W halten in Bauchlage', 40), p(20)]),
      cd('Thoracic Open-Book', 60), cd('Beinrückseite dehnen', 60), cd('Bauchatmung', 60)] },
  { id: 'str_40', track: 'track_strength', duration: 40, minTier: 'C', title: 'Ganzkörper-Volumen (6 Muster)',
    description: 'Alle Grundmuster + Core. Mit 2 Kurzhanteln.',
    split: [75, 15, 10], weekly_category: 'strength', intensity_tier: 'moderate', patterns: ['hinge', 'h_push', 'h_pull', 'v_push', 'v_pull', 'core'],
    segments: [wu('Lockeres Aufwärmen', 90), wu('Katze-Kuh, Open-Book, Wandgleiten mit den Armen', 120), wu('Leichte Aufwärmsätze', 90),
      ...rounds(3, [w('Kreuzheben mit Kurzhanteln', 45), p(45), w('Liegestütz', 45), p(45)]),
      p(60, 'Wechsel'),
      ...rounds(3, [w('Glute Bridge / Hip Thrust', 45), p(45), w('Türtuch-Rudern / Y-T-W in Bauchlage', 45), p(45)]),
      p(60, 'Wechsel'),
      ...circuit(2, 40, 20, ['Pike Push-up', 'Y-W-Zug in Bauchlage', 'Dead Bug', 'Side Plank links/rechts', 'Bird Dog']),
      cd('Brust & Lat dehnen', 60), cd('Hüftbeuger dehnen', 60), cd('Gesäß & Beinrückseite dehnen', 120), cd('Atmung', 60)] },

  // ---------------- track_endurance
  { id: 'end_05', track: 'track_endurance', duration: 5, title: 'Puls-Kick',
    description: 'Drei kurze Spitzen ohne Sprünge. Kein Equipment.',
    split: [10, 70, 20], weekly_category: 'hiit_hybrid', intensity_tier: 'low', patterns: [],
    segments: [wu('Lockeres Gehen am Platz + Armkreisen', 60),
      ...rounds(3, [w('Zügig: Knieheben im Marsch oder Step-Jacks', 30), p(30, 'Lockeres Gehen')]),
      cd('Ruhiges Gehen & Ausatmen', 60)] },
  { id: 'end_10_e', track: 'track_endurance', duration: 10, title: 'Cardio ohne Sprünge',
    description: 'Vier einfache Aerobic-Schritte mit Gehpausen. Wohnungstauglich.',
    split: [10, 70, 20], weekly_category: 'zone2', intensity_tier: 'low', patterns: [],
    segments: [wu('Marschieren + Armkreisen', 60),
      w('Step-Touch', 60), p(60, 'Lockeres Gehen'), w('Knieheben im Marsch', 60), p(60, 'Lockeres Gehen'),
      w('Step-Jacks', 60), p(60, 'Lockeres Gehen'), w('Step-Touch', 60), p(60, 'Lockeres Gehen'),
      cd('Ausgehen + Wadendehnung', 60)] },
  { id: 'end_20_e', track: 'track_endurance', duration: 20, title: 'Geh-Intervalle',
    description: '7 × 1 Min. sehr zügig, dazwischen locker. Draußen oder Laufband.',
    split: [5, 70, 25], weekly_category: 'zone2', intensity_tier: 'low', patterns: [],
    segments: [wu('Zügiges Gehen', 180), ...rounds(7, [w('Sehr zügiges Gehen', 60), p(60, 'Lockeres Gehen')]),
      cd('Ausgehen + Waden-/Oberschenkeldehnung', 180)] },
  { id: 'end_10', track: 'track_endurance', duration: 10, minTier: 'D', title: 'Low-Impact-Intervall',
    description: '4 × 60 s fordernd (~80 % HFmax), ohne Sprünge.',
    split: [15, 65, 20], weekly_category: 'hiit_hybrid', intensity_tier: 'moderate', patterns: [],
    segments: [wu('Marschieren + Armkreisen', 60),
      w('Zügige Step-Jacks', 60), p(60, 'Lockeres Gehen'), w('Zügiges Knieheben', 60), p(60, 'Lockeres Gehen'),
      w('Walkout', 60), p(60, 'Lockeres Gehen'), w('Zügige Step-Jacks', 60), p(60, 'Lockeres Gehen'),
      cd('Ausgehen + Wadendehnung', 60)] },
  { id: 'end_20', track: 'track_endurance', duration: 20, minTier: 'D', title: 'Walk-Jog-Progression',
    description: 'Einsteiger-Intervalle Joggen/Gehen. Outdoor, Laufband oder Rad.',
    split: [5, 70, 25], weekly_category: 'zone2', intensity_tier: 'moderate', patterns: [],
    segments: [wu('Zügiges Gehen', 180), ...rounds(7, [w('Lockeres Joggen (RPE 6)', 60), p(60, 'Gehen (RPE 3)')]),
      cd('Ausgehen + Waden-/Oberschenkeldehnung', 180)] },
  { id: 'end_30', track: 'track_endurance', duration: 30, title: 'Zone-2-Grundlagenausdauer',
    description: 'Zügiges Gehen, Rad oder Crosstrainer. Ganze Sätze müssen noch gehen.',
    split: [0, 70, 30], weekly_category: 'zone2', intensity_tier: 'low', patterns: [],
    segments: [wu('Langsam einwalken / einradeln', 240), w('Gleichmäßig in Zone 2', 1320),
      cd('Ausgehen + Waden und Hüfte dehnen', 240)] },
  { id: 'end_40_e', track: 'track_endurance', duration: 40, title: 'Lange Runde',
    description: 'Eine lange, gleichmäßige Runde zu Fuß oder auf dem Rad. Dauer zählt, nicht Tempo.',
    split: [0, 70, 30], weekly_category: 'zone2', intensity_tier: 'low', patterns: [],
    segments: [wu('Langsam einwalken / einradeln', 300), w('Gleichmäßig in Zone 2', 1800),
      cd('Ausgehen + Waden-/Oberschenkeldehnung', 300)] },
  { id: 'end_40', track: 'track_endurance', duration: 40, minTier: 'B', title: 'Norwegian 4×4 (VO2max)',
    description: '4 × 4 Min. bei 90–95 % HFmax. Am besten auf dem Rad, Crosstrainer oder bergauf gehend.',
    split: [5, 75, 20], weekly_category: 'hiit_hybrid', intensity_tier: 'high', patterns: [],
    segments: [wu('Locker eingehen / radeln (60–70 % HFmax)', 600),
      w('Hart, aber konstant (90–95 % HFmax)', 240), p(180, 'Aktive Erholung (~70 % HFmax)'),
      w('Hart, aber konstant (90–95 % HFmax)', 240), p(180, 'Aktive Erholung (~70 % HFmax)'),
      w('Hart, aber konstant (90–95 % HFmax)', 240), p(180, 'Aktive Erholung (~70 % HFmax)'),
      w('Hart, aber konstant (90–95 % HFmax)', 240),
      cd('Locker ausgehen / ausradeln', 300)] },

  // ---------------- track_weightloss
  { id: 'wt_05', track: 'track_weightloss', duration: 5, title: 'Alltags-Reset: Mobility & Check',
    description: 'Stressabbau, Haltung, Habit-Trigger.',
    split: [10, 10, 80], weekly_category: 'mobility', intensity_tier: 'low', patterns: ['core'],
    segments: [wu('Schulter-, Nacken- & Wirbelsäulenkreisen', 60), w('Katze-Kuh', 60), w('Hüftkreisen im Stand', 60),
      w('Langsame Good Mornings', 60), cd('4-4-6-Atmung', 60)] },
  { id: 'wt_10', track: 'track_weightloss', duration: 10, title: 'NEAT-Boost: Walk + Stretch',
    description: '~1.000 Zusatzschritte, ideal nach einer Mahlzeit.',
    split: [0, 35, 65], weekly_category: 'zone2', intensity_tier: 'low', patterns: [],
    segments: [w('Zügiges Gehen (durch die Nase atmen)', 480), cd('Hüftbeuger- & Wadendehnung im Stand', 120)] },
  { id: 'wt_20', track: 'track_weightloss', duration: 20, title: 'Muskelerhalt-Light + Flow',
    description: 'Defizit-tauglicher Muskelerhalt ohne Erschöpfung.',
    split: [30, 15, 55], weekly_category: 'strength', intensity_tier: 'low', patterns: ['squat', 'h_push', 'hinge', 'h_pull', 'core'],
    segments: [wu('Gehen am Platz, Schulter-/Hüftkreisen', 180),
      ...rounds(2, [...circuit(1, 40, 20, ['Aufstehen vom Stuhl', 'Wand-/Knie-Liegestütz', 'Glute Bridge', 'T-W in Bauchlage', 'Bird Dog'], 'Ruhige Pause'), w('Lockeres Marschieren', 120)]),
      cd('Brustkorb, Beinrückseite, ruhiges Atmen', 180)] },
  { id: 'wt_30', track: 'track_weightloss', duration: 30, title: 'Low-Stress Fettverbrennung (Zone 2)',
    description: 'Gesprächstempo, minimiert kompensatorischen Hunger.',
    split: [0, 40, 60], weekly_category: 'zone2', intensity_tier: 'low', patterns: [],
    segments: [wu('Entspanntes Einwalken', 180), w('Zügiges Gehen, Incline-Walk oder leichtes Radeln (locker)', 1440),
      cd('Ausgehen + Hüft-/Wadendehnung', 180)] },
  { id: 'wt_40', track: 'track_weightloss', duration: 40, title: 'Stoffwechsel-Basis: Zone 2 + Mobility',
    description: 'Verbrauch, Gelenkpflege und Erholung.',
    split: [10, 30, 60], weekly_category: 'zone2', intensity_tier: 'low', patterns: ['core'],
    segments: [wu('Lockeres Gehen', 180), w('Zone-2-Gehen / Walking-Pad / Rad (locker)', 1320),
      ...rounds(2, [w('Katze-Kuh', 60), w('Bird Dog', 60), w('Open-Book links', 60), w('Open-Book rechts', 60),
        w('Thread the Needle', 60), w("Kindhaltung / Brust", 60)]),
      cd('Box-Breathing / 4-7-8', 180)] },

  // ---------------- Videotrainings (Yoga zählt bis zur Neuordnung der Bereiche zum Psycho-Bereich)
  { id: 'vid_yoga_15', track: 'track_weightloss', duration: 15, video: 'zSqsVmMdODo', title: 'Yoga für den Einstieg: Ganzkörper',
    description: 'Dehnung für den ganzen Körper. Video von Laufen und Dehnen.',
    split: [15, 15, 70], weekly_category: 'mobility', intensity_tier: 'low', patterns: [], segments: [w('Videotraining', 900)] },
  { id: 'vid_yoga_30_flow', track: 'track_weightloss', duration: 30, video: 'UAOVEEKYTEA', title: 'Sanfter Yoga-Flow',
    description: 'Ruhiger Flow ohne Kniebeugen, 25 bis 30 Minuten. Video von FIT&BALANCED.',
    split: [25, 15, 60], weekly_category: 'mobility', intensity_tier: 'low', patterns: [], segments: [w('Videotraining', 1800)] },
  { id: 'vid_yoga_30_liegen', track: 'track_weightloss', duration: 30, video: 'yyglB8F7d1M', effort: 0.7, title: 'Yoga nur im Liegen',
    description: 'Entspannung und Dehnung auf der Matte. Gut für müde Tage. Video von YOGABASICS.',
    split: [10, 10, 80], weekly_category: 'mobility', intensity_tier: 'low', patterns: [], segments: [w('Videotraining', 1800)] },

  // ---------------- combo_str_end
  { id: 'cse_05', track: 'combo_str_end', duration: 5, title: 'Hybrid-EMOM',
    description: 'Jede volle Minute starten, Rest der Minute Pause.',
    split: [45, 45, 10], weekly_category: 'hiit_hybrid', intensity_tier: 'moderate', patterns: ['squat', 'h_push', 'h_pull', 'core'],
    segments: [wu('Marschieren + Armkreisen', 30), w('12× vom Stuhl aufstehen, dann Pause', 60), w('8–10× Liegestütze, dann Pause', 60),
      w('30 s Step-Jacks, dann Pause', 60), w('10× Schneeengel in Bauchlage + 15 s Plank', 60), cd('Auslockern', 30)] },
  { id: 'cse_10', track: 'combo_str_end', duration: 10, minTier: 'D', title: 'Hybrid-Sprint-Circuit',
    description: '2 Runden × 4 Stationen, 40/20.',
    split: [45, 45, 10], weekly_category: 'hiit_hybrid', intensity_tier: 'high', patterns: ['hinge', 'h_push', 'core'],
    segments: [wu('Step-Jacks + Hüft-/Schulterkreisen', 60),
      ...circuit(2, 40, 20, ['Kreuzheben mit Kurzhanteln', 'Liegestütze', 'Step-Jacks', 'Plank Shoulder Taps / W heben in Bauchlage']),
      cd('Brust + Atmung', 60)] },
  { id: 'cse_20', track: 'combo_str_end', duration: 20, minTier: 'D', title: 'EMOM-20 Hybrid-Basis',
    description: '3 Durchgänge × 5 Stationen, 40/20. Stuhl und Kurzhanteln.',
    split: [45, 45, 10], weekly_category: 'hiit_hybrid', intensity_tier: 'high', patterns: ['squat', 'h_push', 'h_pull'],
    segments: [wu('Marschieren am Platz', 60), wu('Hüftkreisen & Walkouts', 60), wu('Schulterblatt-Liegestütz & Glute Bridge', 60),
      ...circuit(3, 40, 20, ['Aufstehen vom Stuhl', 'Liegestütze', 'Zügige Step-Jacks', 'Rudern mit Hanteln oder Flaschen', 'Walkout']),
      cd('Brust, Hüftbeuger, Atmung', 120)] },
  { id: 'cse_30', track: 'combo_str_end', duration: 30, minTier: 'C', title: 'Kraft zuerst + Cardio-Finisher',
    description: 'Kraftblock, dann 8 Intervalle. Mit 2 Kurzhanteln.',
    split: [45, 45, 10], weekly_category: 'hiit_hybrid', intensity_tier: 'high', patterns: ['squat', 'hinge', 'h_push', 'h_pull', 'v_push', 'core'],
    segments: [wu('Lockeres Cardio', 120), wu('Mobility & Aufwärm-Durchgang', 120),
      ...circuit(2, 45, 25, ['Kreuzheben mit Kurzhanteln', 'Liegestütze', 'Türtuch-Rudern / Y-T-W in Bauchlage', 'Single-Leg Bridge', 'Pike Push-up', 'Dead Bug']),
      p(60, 'Wechsel'),
      ...rounds(8, [w('Fordernd: Rad, Step-Jacks oder zügiges Knieheben', 30), p(30, 'Locker')]),
      cd('Ausgehen + Dehnen', 180)] },
  { id: 'cse_40', track: 'combo_str_end', duration: 40, minTier: 'C', title: 'Hybrid-Engine: Kraft + Intervalle',
    description: '18 Min. Kraft, 12 Min. Intervalle (Rad/Ergometer bevorzugt).',
    split: [45, 45, 10], weekly_category: 'hiit_hybrid', intensity_tier: 'high', patterns: ['squat', 'h_push', 'h_pull', 'hinge', 'v_push', 'core'],
    segments: [wu('Aufwärmen: Marschieren, Arm- und Hüftkreisen', 300),
      ...circuit(3, 40, 20, ['Aufstehen vom Stuhl', 'Liegestütz', 'Türtuch-Rudern / Y-T-W in Bauchlage', 'Kreuzheben mit Kurzhanteln', 'Pike Push-up', 'Plank / Anti-Rotation']),
      p(60, 'Wechsel'),
      ...rounds(6, [w('Hart (~85 % HFmax)', 60), p(60, 'Locker')]),
      cd('Ausgehen/Ausradeln + Dehnen', 240)] },

  // ---------------- combo_str_wt
  { id: 'csw_05', track: 'combo_str_wt', duration: 5, title: 'Metabolic Kraft-Snack',
    description: '2 Runden flüssig ohne Pause.',
    split: [45, 10, 45], weekly_category: 'strength', intensity_tier: 'low', patterns: ['squat', 'hinge', 'h_push', 'h_pull'],
    segments: [wu('Hüft- & Schulterkreisen', 30),
      ...rounds(2, [w('Aufstehen vom Stuhl', 30), w('Glute Bridge', 30), w('Wand-/Knie-Liegestütze', 30), w('W in Bauchlage, Schulterblätter zusammen', 30)]),
      cd('Dehnung & Atmung', 30)] },
  { id: 'csw_10', track: 'combo_str_wt', duration: 10, title: 'Core & Haltung Recomp',
    description: 'Haltung, Gesäß, Core.',
    split: [45, 15, 40], weekly_category: 'strength', intensity_tier: 'low', patterns: ['h_pull', 'hinge', 'core'],
    segments: [wu('Katze-Kuh + Armkreisen', 60),
      ...circuit(2, 40, 20, ['Bird Dog', 'Schneeengel in Bauchlage', 'Glute Bridge March', 'Dead Bug']),
      cd("Kindhaltung + tiefes Atmen", 60)] },
  { id: 'csw_20', track: 'combo_str_wt', duration: 20, title: 'Recomp-Zirkel: Große Muskeln',
    description: '3 Runden × 5 Übungen, 45/15. Stuhl und leichte Hanteln oder Flaschen.',
    split: [45, 15, 40], weekly_category: 'strength', intensity_tier: 'moderate', patterns: ['squat', 'h_push', 'hinge', 'h_pull', 'core'],
    segments: [wu('Aufwärmen: Marschieren, Arm- und Hüftkreisen', 180),
      ...circuit(3, 45, 15, ['Aufstehen vom Stuhl', 'Wand-/Knie-Liegestütz', 'Glute Bridge', 'Rudern mit Hanteln oder Flaschen', 'Dead Bug'], 'Wechsel'),
      cd('Ganzkörper-Dehnung', 120)] },
  { id: 'csw_30', track: 'combo_str_wt', duration: 30, minTier: 'D', title: 'Strength-First Recomp (Supersätze)',
    description: 'Supersätze mit aktiven Geh-Pausen.',
    split: [45, 15, 40], weekly_category: 'strength', intensity_tier: 'moderate', patterns: ['squat', 'hinge', 'h_push', 'h_pull', 'v_push', 'core'],
    segments: [wu('Aufwärmen: Marschieren, Arm- und Hüftkreisen', 240),
      ...rounds(3, [w('Aufstehen vom Stuhl', 40), p(15), w('Kreuzheben mit Kurzhanteln', 40), p(45, 'Gehen am Platz')]),
      ...rounds(3, [w('Liegestütze', 40), p(15), w('Rudern mit Hanteln oder Flaschen', 40), p(45, 'Gehen am Platz')]),
      p(60, 'Wechsel'),
      ...circuit(2, 45, 15, ['Schulterdrücken mit Hanteln oder Flaschen', 'Seitliches Beinheben links', 'Seitliches Beinheben rechts', 'Dead Bug']),
      cd('Dehnen', 180)] },
  { id: 'csw_40', track: 'combo_str_wt', duration: 40, minTier: 'D', title: 'Ganzkörper-Recomp + Zone-2-Abschluss',
    description: 'Kraftblock, dann 12 Min. Zone 2.',
    split: [45, 15, 40], weekly_category: 'strength', intensity_tier: 'moderate', patterns: ['squat', 'h_push', 'h_pull', 'hinge', 'v_push', 'core'],
    segments: [wu('Aufwärmen: Marschieren, Arm- und Hüftkreisen', 240),
      ...circuit(1, 45, 45, ['Aufstehen vom Stuhl', 'Liegestütz', 'Rudern mit Hanteln oder Flaschen', 'Kreuzheben mit Kurzhanteln', 'Schulterdrücken mit Hanteln oder Flaschen', 'Dead Bug']),
      w('Aktives Gehen', 120),
      ...circuit(1, 45, 45, ['Aufstehen vom Stuhl', 'Liegestütz', 'Rudern mit Hanteln oder Flaschen', 'Kreuzheben mit Kurzhanteln', 'Schulterdrücken mit Hanteln oder Flaschen', 'Dead Bug']),
      w('Zügiges Gehen / Walking-Pad / Rad (Gesprächstempo)', 720),
      cd('Brust, Hüfte, Oberschenkel + Atmung', 240)] },

  // ---------------- combo_end_wt
  { id: 'cew_05', track: 'combo_end_wt', duration: 5, title: 'Tempo-Walk-Snack',
    description: 'Low-Impact-Pulsimpuls.',
    split: [5, 45, 50], weekly_category: 'zone2', intensity_tier: 'low', patterns: [],
    segments: [wu('Lockeres Gehen + Schultern lockern', 30),
      ...rounds(4, [w('Sehr zügiges Gehen', 45), p(15, 'Lockeres Gehen')]), cd('Auslockern', 30)] },
  { id: 'cew_10', track: 'combo_end_wt', duration: 10, title: 'Low-Impact Pulse-Flow',
    description: 'Gelenkschonend, wohnungstauglich.',
    split: [10, 45, 45], weekly_category: 'zone2', intensity_tier: 'low', patterns: [],
    segments: [wu('Marschieren + Armkreisen', 60),
      ...circuit(2, 45, 15, ['Step-Jacks', 'Knieheben im Marsch', 'Wadenheben im Stand', 'Step-Touch'], 'Lockeres Gehen'),
      cd('Waden-/Hüftdehnung', 60)] },
  { id: 'cew_20', track: 'combo_end_wt', duration: 20, title: 'Fat-Burn Tempo-Wechsel',
    description: 'Zone 2 mit kurzen Zone-3-Abschnitten.',
    split: [5, 45, 50], weekly_category: 'zone2', intensity_tier: 'moderate', patterns: [],
    segments: [wu('Einwalken / leichtes Einradeln', 180),
      ...rounds(4, [w('Lockeres Gesprächstempo (Zone 2)', 150), w('Zügig, leicht außer Atem (Zone 3 / Steigung)', 60)]),
      cd('Ausgehen + Dehnung', 180)] },
  { id: 'cew_30', track: 'combo_end_wt', duration: 30, minTier: 'D', title: 'Micro-HIIT + Zone 2',
    description: 'Verbrauch ohne Appetit-Spitze.',
    split: [10, 45, 45], weekly_category: 'zone2', intensity_tier: 'moderate', patterns: [],
    segments: [wu('Einwalken / Einradeln', 240), w('Zone 2 (60–70 % HFmax)', 960),
      ...rounds(6, [w('Deutlich zügig / hart', 20), p(40, 'Ganz locker')]), cd('Ausgehen + kurzes Dehnen', 240)] },
  { id: 'cew_40', track: 'combo_end_wt', duration: 40, title: 'Ausdauer-Shape Deluxe: Zone 2 + Core',
    description: '24 Min. Zone 2, dann Core-Finish.',
    split: [10, 45, 45], weekly_category: 'zone2', intensity_tier: 'low', patterns: ['core', 'hinge'],
    segments: [wu('Einwalken / Einradeln', 240), w('Zone-2-Ausdauer (zügiges Gehen oder Rad)', 1440),
      ...circuit(2, 40, 20, ['Dead Bug', 'Side Plank links', 'Side Plank rechts', 'Glute Bridge']),
      cd('Hüftbeuger, Beinrückseite, Brustöffner', 240)] },
]

export interface DailyDef { id: string; kind: 'exercise' | 'goal'; title: string; fallback?: string; check: string; target?: number; split: Split }
export const DAILIES: DailyDef[] = [
  { id: 'daily_ex_01', kind: 'exercise', title: '20× Step-Jacks (Hampelmann ohne Sprung)', fallback: '1 Min. auf der Stelle marschieren', check: 'manual', split: [10, 70, 20] },
  { id: 'daily_ex_02', kind: 'exercise', title: '12× vom Stuhl aufstehen und hinsetzen', fallback: 'Mit den Händen abstützen', check: 'manual', split: [70, 10, 20] },
  { id: 'daily_ex_03', kind: 'exercise', title: '10× Liegestütze', fallback: 'Wand, Tisch oder Knie', check: 'manual', split: [80, 0, 20] },
  { id: 'daily_ex_04', kind: 'exercise', title: '30 Sek. Plank', fallback: 'Auf den Knien', check: 'manual', split: [70, 0, 30] },
  { id: 'daily_ex_05', kind: 'exercise', title: '15× Glute Bridge (oben 2 Sek. halten)', check: 'manual', split: [70, 0, 30] },
  { id: 'daily_ex_06', kind: 'exercise', title: '12× Schneeengel in Bauchlage (langsam)', check: 'manual', split: [70, 0, 30] },
  { id: 'daily_ex_07', kind: 'exercise', title: '10× Katze-Kuh (ruhiges Tempo)', check: 'manual', split: [20, 10, 70] },
  { id: 'daily_ex_08', kind: 'exercise', title: '20× abwechselnd Knieheben im Stand (zügig)', check: 'manual', split: [10, 60, 30] },
  { id: 'daily_goal_01', kind: 'goal', title: '5.000 Schritte erreichen', check: 'steps', target: 5000, split: [0, 60, 40] },
  { id: 'daily_goal_02', kind: 'goal', title: '7.500 Schritte erreichen', check: 'steps', target: 7500, split: [0, 65, 35] },
  { id: 'daily_goal_03', kind: 'goal', title: 'Alle Mahlzeiten des Tages im Kalorientagebuch erfasst', check: 'calorie_log', split: [0, 0, 100] },
  { id: 'daily_goal_04', kind: 'goal', title: '10 Minuten am Stück spazieren gehen', check: 'manual', split: [0, 50, 50] },
  { id: 'daily_goal_05', kind: 'goal', title: 'Kalorienziel eingehalten', check: 'deficit', split: [0, 0, 100] },
  { id: 'daily_goal_06', kind: 'goal', title: '2 Liter Wasser getrunken', check: 'manual', split: [0, 0, 100] },
  { id: 'daily_goal_07', kind: 'goal', title: '30 aktive Bewegungsminuten', check: 'active_minutes', target: 30, split: [10, 55, 35] },
  { id: 'daily_goal_08', kind: 'goal', title: '5 Minuten dehnen', check: 'manual', split: [20, 10, 70] },
]

/** Aufträge: annehmen und im Zeitraum erfüllen. {kcal} = Kalorienziel, das der GM einträgt. */
export interface MissionDef {
  id: string; category: 'kcal' | 'training'; kind: 'kcal_streak' | 'kcal_days' | 'training_count' | 'training_minutes'
  title: string; description: string; target: number; days: number; points: number; xp: number; split: Split
}
export const MISSIONS: MissionDef[] = [
  { id: 'kcal_streak_3', category: 'kcal', kind: 'kcal_streak', title: '3 Tage in Folge unter {kcal} kcal', description: 'Der Einstieg. Alles eintragen und unter der Grenze bleiben.', target: 3, days: 7, points: 75, xp: 120, split: [0, 0, 100] },
  { id: 'kcal_streak_5', category: 'kcal', kind: 'kcal_streak', title: '5 Tage in Folge unter {kcal} kcal', description: 'Eine ganze Arbeitswoche durchhalten.', target: 5, days: 10, points: 140, xp: 220, split: [0, 0, 100] },
  { id: 'kcal_streak_7', category: 'kcal', kind: 'kcal_streak', title: '7 Tage in Folge unter {kcal} kcal', description: 'Eine komplette Woche inklusive Wochenende.', target: 7, days: 14, points: 220, xp: 340, split: [0, 0, 100] },
  { id: 'kcal_days_10', category: 'kcal', kind: 'kcal_days', title: '10 von 14 Tagen unter {kcal} kcal', description: 'Ausrutscher sind erlaubt. Es zählt, was nach zwei Wochen übrig ist.', target: 10, days: 14, points: 300, xp: 450, split: [0, 0, 100] },
  { id: 'training_3', category: 'training', kind: 'training_count', title: '3 Trainings in 7 Tagen', description: 'Egal welche und wie lang.', target: 3, days: 7, points: 60, xp: 100, split: [34, 33, 33] },
  { id: 'training_90', category: 'training', kind: 'training_minutes', title: '90 Trainingsminuten in 7 Tagen', description: 'Frei aufteilbar, zum Beispiel 3 × 30 Minuten.', target: 90, days: 7, points: 100, xp: 160, split: [34, 33, 33] },
  { id: 'training_150', category: 'training', kind: 'training_minutes', title: '150 Trainingsminuten in 7 Tagen', description: 'Das Wochenziel der Weltgesundheitsorganisation.', target: 150, days: 7, points: 180, xp: 280, split: [34, 33, 33] },
]

// element = Angriffselement (bestimmt fangbare Pokémon), partnerDex = Startpartner im Team-Slot
export const TRACKS = [
  { id: 'track_strength', element: 'fire', partnerDex: 136, category: 'base', sort: 1, requires: [] as string[] },
  { id: 'track_endurance', element: 'electric', partnerDex: 135, category: 'base', sort: 2, requires: [] as string[] },
  { id: 'track_weightloss', element: 'psychic', partnerDex: 196, category: 'base', sort: 3, requires: [] as string[] },
  { id: 'combo_str_end', element: 'dark', partnerDex: 197, category: 'combo', sort: 4, requires: ['track_strength', 'track_endurance'] },
  { id: 'combo_str_wt', element: 'grass', partnerDex: 470, category: 'combo', sort: 5, requires: ['track_strength', 'track_weightloss'] },
  { id: 'combo_end_wt', element: 'ice', partnerDex: 471, category: 'combo', sort: 6, requires: ['track_endurance', 'track_weightloss'] },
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
  tier('track_endurance', 'E', 1, 'Erste Prüfung', '20 Min. zügiges Gehen / Walken'),
  tier('track_endurance', 'D', 2, 'Zweite Prüfung', '30 Min. zügiges Gehen am Stück oder 15 Min. Gehen/Joggen im Wechsel'),
  tier('track_endurance', 'C', 3, 'Dritte Prüfung', '5 km ohne Gehpause joggen'),
  tier('track_endurance', 'B', 4, 'Vierte Prüfung', '10 km durchlaufen'),
  tier('track_endurance', 'A', 5, 'Fünfte Prüfung', 'Halbmarathon (21,1 km) finishen'),
  tier('track_endurance', 'S', 6, 'Finale Prüfung', 'Marathon (42,2 km) in persönlicher Zielzeit'),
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
