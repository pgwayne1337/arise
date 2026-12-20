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
  split: Split
  points: number
  xp: number
  weekly_category: 'strength' | 'zone2' | 'hiit_hybrid' | 'mobility'
  intensity_tier: 'low' | 'moderate' | 'high'
  patterns: string[]
  segments: Segment[]
}

export const QUESTS: QuestDef[] = [
  // ---------------- track_strength
  { id: 'str_05', track: 'track_strength', duration: 5, title: 'Kraft-Snack: Ganzkörper-Aktivierung',
    description: 'Kniebeugen, Liegestütze, Glute Bridge. Upgrade: Kurzhantel bei Kniebeugen.',
    split: [70, 10, 20], points: 25, xp: 40, weekly_category: 'strength', intensity_tier: 'low', patterns: ['squat', 'h_push', 'hinge'],
    segments: [wu('Armkreisen + Schulterblatt-Ziehen', 30),
      ...rounds(2, [w('Kniebeugen', 30), p(10, 'Wechsel'), w('Liegestütze (Wand oder Standard)', 30), p(10, 'Wechsel'), w('Glute Bridge', 30), p(10, 'Wechsel')]),
      cd('Brustöffner & tiefes Atmen', 30)] },
  { id: 'str_10', track: 'track_strength', duration: 10, title: 'Rücken & Core Stabilisator',
    description: 'Zug-Muster und Core. Upgrade: Widerstandsband Pull-Apart.',
    split: [75, 10, 15], points: 45, xp: 70, weekly_category: 'strength', intensity_tier: 'low', patterns: ['h_pull', 'v_pull', 'core'],
    segments: [wu('Katze-Kuh', 30), wu('Schulterkreisen', 30), wu('Scapula Push-ups', 30),
      ...rounds(3, [w('Prone Y-T-W', 35), p(15), w('Reverse Snow Angels', 35), p(15), w('Dead Bug', 35), p(15)]),
      cd("Child's Pose", 30), cd('Brustdehnung', 30)] },
  { id: 'str_20', track: 'track_strength', duration: 20, title: 'Komplett-Kraft A: Alle Grundmuster',
    description: '3 Runden × 5 Stationen. Upgrade: Kurzhantel/Kettlebell, Band.',
    split: [70, 20, 10], points: 75, xp: 120, weekly_category: 'strength', intensity_tier: 'moderate', patterns: ['squat', 'h_push', 'h_pull', 'hinge', 'core'],
    segments: [wu('Jumping Jacks / Marsch', 60), wu('Hüftkreisen & Lunge-Twist', 60), wu('10× Kniebeugen & Wall Slides', 60),
      ...circuit(1, 40, 20, ['Kniebeugen', 'Liegestütze', 'Türtuch-Rudern (Fallback: Reverse Snow Angels)', 'Glute Bridge', 'Dead Bug oder Plank']),
      ...circuit(2, 40, 20, ['Kniebeugen', 'Liegestütze', 'Türtuch-Rudern (Fallback: Reverse Snow Angels)', 'Glute Bridge einbeinig', 'Dead Bug oder Plank']),
      cd('Hüftbeuger links', 30), cd('Hüftbeuger rechts', 30), cd('Brust', 30), cd('Auslockern', 30)] },
  { id: 'str_30', track: 'track_strength', duration: 30, title: 'Push/Pull + Untere Kette',
    description: 'Drei Blöcke: Beine, Oberkörper, Core & Zug. Upgrade: Kurzhantel, Band.',
    split: [75, 15, 10], points: 115, xp: 190, weekly_category: 'strength', intensity_tier: 'moderate', patterns: ['squat', 'hinge', 'h_push', 'h_pull', 'v_push', 'core'],
    segments: [wu('Puls hochfahren', 60), wu('Schulter-Mobility', 60), wu('Hip Hinges & Inchworms', 60), wu('10× Kniebeugen + 5× Wand-Liegestütze', 60),
      ...rounds(3, [w('Reverse Lunges / Split Squats', 40), p(20), w('Single-Leg Glute Bridge', 40), p(20)]),
      p(60, 'Wechsel'),
      ...rounds(3, [w('Liegestütze', 45), p(15), w('Türtuch-Rudern (Fallback: Prone Y-T-W)', 45), p(15), w('Pike Push-up', 40), p(20)]),
      p(60, 'Wechsel'),
      ...rounds(2, [w('Side Plank links', 40), p(20), w('Side Plank rechts', 40), p(20), w('Prone W-Hold', 40), p(20)]),
      cd('Thoracic Open-Book', 60), cd('Hamstrings dehnen', 60), cd('Bauchatmung', 60)] },
  { id: 'str_40', track: 'track_strength', duration: 40, title: 'Ganzkörper-Volumen (6 Muster)',
    description: 'Alle 6 Grundmuster + Core. Upgrade: Kurzhantel, Kettlebell, Klimmzugstange.',
    split: [75, 15, 10], points: 155, xp: 260, weekly_category: 'strength', intensity_tier: 'moderate', patterns: ['squat', 'hinge', 'h_push', 'h_pull', 'v_push', 'v_pull', 'core'],
    segments: [wu('Raise: lockeres Aufwärmen', 90), wu("Cat-Cow, 90-90, World's Greatest Stretch, Wall Slides", 120), wu('Leichte Aufwärmsätze', 90),
      ...rounds(3, [w('Kniebeuge (Tempo 3-1-1)', 45), p(45), w('Liegestütz', 45), p(45)]),
      p(60, 'Wechsel'),
      ...rounds(3, [w('Single-Leg RDL / Hip Thrust', 45), p(45), w('Türtuch-Rudern / Prone Y-T-W', 45), p(45)]),
      p(60, 'Wechsel'),
      ...circuit(2, 40, 20, ['Pike Push-up', 'Prone Y-W Pulldown', 'Dead Bug', 'Side Plank links/rechts', 'Bird Dog']),
      cd('Brust & Lat dehnen', 60), cd('Hüftbeuger dehnen', 60), cd('Gesäß & Hamstrings dehnen', 120), cd('Atmung', 60)] },

  // ---------------- track_endurance
  { id: 'end_05', track: 'track_endurance', duration: 5, title: 'Puls-Kick (VO2-Snack)',
    description: 'Kurze Spitzen bei RPE 7–8. Kein Equipment.',
    split: [10, 70, 20], points: 25, xp: 40, weekly_category: 'hiit_hybrid', intensity_tier: 'moderate', patterns: [],
    segments: [wu('Lockeres Gehen am Platz + Armkreisen', 60),
      ...rounds(3, [w('Zügig: High Knees, Step-Jack oder Hampelmann', 30), p(30, 'Lockeres Gehen')]),
      cd('Ruhiges Gehen & Ausatmen', 60)] },
  { id: 'end_10', track: 'track_endurance', duration: 10, title: 'Bodyweight-Intervall',
    description: '4 × 60 s fordernd (~80 % HFmax). Low-Impact-Varianten erlaubt.',
    split: [15, 65, 20], points: 45, xp: 75, weekly_category: 'hiit_hybrid', intensity_tier: 'high', patterns: ['squat'],
    segments: [wu('Lockere Hampelmänner / Marschieren', 60),
      w('Burpees ohne Liegestütz', 60), p(60, 'Lockeres Gehen'), w('High Knees', 60), p(60, 'Lockeres Gehen'),
      w('Split-Squat-Hops / Ausfallschritte', 60), p(60, 'Lockeres Gehen'), w('Squat-Jumps / zügige Kniebeugen', 60), p(60, 'Lockeres Gehen'),
      cd('Ausgehen + Wadendehnung', 60)] },
  { id: 'end_20', track: 'track_endurance', duration: 20, title: 'Walk-Jog-Progression',
    description: 'Einsteiger-Intervalle Joggen/Gehen. Outdoor, Laufband oder Rad.',
    split: [5, 70, 25], points: 75, xp: 120, weekly_category: 'zone2', intensity_tier: 'moderate', patterns: [],
    segments: [wu('Zügiges Gehen', 180), ...rounds(7, [w('Lockeres Joggen (RPE 6)', 60), p(60, 'Gehen (RPE 3)')]),
      cd('Ausgehen + Waden-/Oberschenkeldehnung', 180)] },
  { id: 'end_30', track: 'track_endurance', duration: 30, title: 'Zone-2-Grundlagenausdauer',
    description: '60–70 % HFmax, ganze Sätze noch sprechbar. Joggen, Power-Walk, Rad oder Crosstrainer.',
    split: [0, 70, 30], points: 110, xp: 175, weekly_category: 'zone2', intensity_tier: 'low', patterns: [],
    segments: [wu('Langsam einlaufen / einwalken / einradeln', 240), w('Gleichmäßig in Zone 2', 1320),
      cd('Ausgehen + Sprunggelenk-/Hüft-Mobility', 240)] },
  { id: 'end_40', track: 'track_endurance', duration: 40, title: 'Norwegian 4×4 (VO2max)',
    description: 'Erst nach solider Zone-2-Basis. 4 × 4 Min. bei 90–95 % HFmax.',
    split: [5, 75, 20], points: 155, xp: 260, weekly_category: 'hiit_hybrid', intensity_tier: 'high', patterns: [],
    segments: [wu('Locker einlaufen / radeln (60–70 % HFmax)', 600),
      w('Hart, aber konstant (90–95 % HFmax)', 240), p(180, 'Aktive Erholung (~70 % HFmax)'),
      w('Hart, aber konstant (90–95 % HFmax)', 240), p(180, 'Aktive Erholung (~70 % HFmax)'),
      w('Hart, aber konstant (90–95 % HFmax)', 240), p(180, 'Aktive Erholung (~70 % HFmax)'),
      w('Hart, aber konstant (90–95 % HFmax)', 240),
      cd('Locker ausgehen / ausradeln', 300)] },

  // ---------------- track_weightloss
  { id: 'wt_05', track: 'track_weightloss', duration: 5, title: 'Alltags-Reset: Mobility & Check',
    description: 'Stressabbau, Haltung, Habit-Trigger.',
    split: [10, 10, 80], points: 25, xp: 40, weekly_category: 'mobility', intensity_tier: 'low', patterns: ['core'],
    segments: [wu('Schulter-, Nacken- & Wirbelsäulenkreisen', 60), w('Katze-Kuh', 60), w('Stehende Hüftöffner / Lunge-Twist', 60),
      w('Langsame Good Mornings / Squat-to-Reach', 60), cd('4-4-6-Atmung + Mahlzeiten-Check', 60)] },
  { id: 'wt_10', track: 'track_weightloss', duration: 10, title: 'NEAT-Boost: Walk + Stretch',
    description: '~1.000 Zusatzschritte, ideal nach einer Mahlzeit.',
    split: [0, 35, 65], points: 45, xp: 65, weekly_category: 'zone2', intensity_tier: 'low', patterns: [],
    segments: [w('Zügiges Gehen (Nasenatmung, RPE 3–4)', 480), cd('Hüftbeuger- & Wadendehnung im Stand', 120)] },
  { id: 'wt_20', track: 'track_weightloss', duration: 20, title: 'Muskelerhalt-Light + Flow',
    description: 'Defizit-tauglicher Muskelerhalt ohne Erschöpfung.',
    split: [30, 15, 55], points: 70, xp: 115, weekly_category: 'strength', intensity_tier: 'low', patterns: ['squat', 'h_push', 'hinge', 'h_pull', 'core'],
    segments: [wu("Gehen am Platz, Schulter-/Hüftkreisen, World's Greatest Stretch", 180),
      ...rounds(2, [...circuit(1, 40, 20, ['Kniebeuge', 'Wand-/Knie-Liegestütz', 'Glute Bridge', 'Prone T-W', 'Bird Dog'], 'Ruhige Pause'), w('Lockeres Marschieren', 120)]),
      cd('Thoracic Stretch, Hamstrings, ruhiges Atmen', 180)] },
  { id: 'wt_30', track: 'track_weightloss', duration: 30, title: 'Low-Stress Fettverbrennung (Zone 2)',
    description: 'Gesprächstempo, minimiert kompensatorischen Hunger.',
    split: [0, 40, 60], points: 105, xp: 170, weekly_category: 'zone2', intensity_tier: 'low', patterns: [],
    segments: [wu('Entspanntes Einwalken', 180), w('Zügiges Gehen, Incline-Walk oder leichtes Radeln (RPE 4)', 1440),
      cd('Ausgehen + Hüft-/Wadendehnung', 180)] },
  { id: 'wt_40', track: 'track_weightloss', duration: 40, title: 'Stoffwechsel-Basis: Zone 2 + Mobility',
    description: 'Verbrauch, Gelenkpflege und Erholung.',
    split: [10, 30, 60], points: 140, xp: 235, weekly_category: 'zone2', intensity_tier: 'low', patterns: ['core'],
    segments: [wu('Lockeres Gehen', 180), w('Zone-2-Gehen / Walking-Pad / Rad (RPE 3–4)', 1320),
      ...rounds(2, [w('Katze-Kuh', 60), w('90/90 Hüfte', 60), w("World's Greatest Stretch links", 60), w("World's Greatest Stretch rechts", 60),
        w('Thread the Needle', 60), w("Child's Pose / Brust", 60)]),
      cd('Box-Breathing / 4-7-8', 180)] },

  // ---------------- combo_str_end
  { id: 'cse_05', track: 'combo_str_end', duration: 5, title: 'Hybrid-EMOM',
    description: 'Jede volle Minute starten, Rest der Minute Pause.',
    split: [45, 45, 10], points: 30, xp: 45, weekly_category: 'hiit_hybrid', intensity_tier: 'moderate', patterns: ['squat', 'h_push', 'h_pull', 'core'],
    segments: [wu('Jumping Jacks + Armkreisen', 30), w('12× Kniebeugen, dann Pause', 60), w('8–10× Liegestütze, dann Pause', 60),
      w('30 s High Knees / Jacks, dann Pause', 60), w('10× Reverse Snow Angels + 15 s Plank', 60), cd('Auslockern', 30)] },
  { id: 'cse_10', track: 'combo_str_end', duration: 10, title: 'Hybrid-Sprint-Circuit',
    description: '2 Runden × 4 Stationen, 40/20.',
    split: [45, 45, 10], points: 50, xp: 80, weekly_category: 'hiit_hybrid', intensity_tier: 'high', patterns: ['squat', 'h_push', 'core'],
    segments: [wu('Step-Jacks + Hüft-/Schulterkreisen', 60),
      ...circuit(2, 40, 20, ['Squat-to-Reach / Jump Squat', 'Liegestütze', 'Mountain Climbers / High Knees', 'Plank Shoulder Taps / Prone W-Lift']),
      cd('Brust + Atmung', 60)] },
  { id: 'cse_20', track: 'combo_str_end', duration: 20, title: 'EMOM-20 Hybrid-Basis',
    description: '3 Durchgänge × 5 Stationen, 40/20. Upgrade: Kettlebell/Kurzhantel.',
    split: [45, 45, 10], points: 80, xp: 130, weekly_category: 'hiit_hybrid', intensity_tier: 'high', patterns: ['squat', 'h_push', 'h_pull'],
    segments: [wu('Jacks / Marsch', 60), wu('Lunge-Twist & Inchworms', 60), wu('Scapular Push-ups & Kniebeugen', 60),
      ...circuit(3, 40, 20, ['Alternierende Ausfallschritte', 'Liegestütze', 'Zügige Mountain Climbers / High Knees', 'Türtuch-Rudern / Prone Y-T-W', 'Modifizierte Step-Burpees']),
      cd('Brust, Hüftbeuger, Atmung', 120)] },
  { id: 'cse_30', track: 'combo_str_end', duration: 30, title: 'Kraft zuerst + Cardio-Finisher',
    description: 'Kraftblock, dann 8 Intervalle. Upgrade: Springseil, Band, Kurzhantel.',
    split: [45, 45, 10], points: 120, xp: 195, weekly_category: 'hiit_hybrid', intensity_tier: 'high', patterns: ['squat', 'hinge', 'h_push', 'h_pull', 'v_push', 'core'],
    segments: [wu('Lockeres Cardio', 120), wu('Mobility & Aufwärm-Durchgang', 120),
      ...circuit(2, 45, 25, ['Split Squats', 'Liegestütze', 'Türtuch-Rudern / Prone Y-T-W', 'Single-Leg Bridge', 'Pike Push-up', 'Dead Bug']),
      p(60, 'Wechsel'),
      ...rounds(8, [w('Fordernd: High Knees / Rad / Springseil / Step-Burpees', 30), p(30, 'Locker')]),
      cd('Ausgehen + Dehnen', 180)] },
  { id: 'cse_40', track: 'combo_str_end', duration: 40, title: 'Hybrid-Engine: Kraft + Intervalle',
    description: '18 Min. Kraft, 12 Min. Intervalle (Rad/Ergometer bevorzugt).',
    split: [45, 45, 10], points: 160, xp: 270, weekly_category: 'hiit_hybrid', intensity_tier: 'high', patterns: ['squat', 'h_push', 'h_pull', 'hinge', 'v_push', 'core'],
    segments: [wu('RAMP-Warm-up', 300),
      ...circuit(3, 40, 20, ['Kniebeuge', 'Liegestütz', 'Türtuch-Rudern / Prone Y-T-W', 'Single-Leg Hinge', 'Pike Push-up', 'Plank / Anti-Rotation']),
      p(60, 'Wechsel'),
      ...rounds(6, [w('Hart (~85 % HFmax)', 60), p(60, 'Locker')]),
      cd('Ausgehen/Ausradeln + Dehnen', 240)] },

  // ---------------- combo_str_wt
  { id: 'csw_05', track: 'combo_str_wt', duration: 5, title: 'Metabolic Kraft-Snack',
    description: '2 Runden flüssig ohne Pause.',
    split: [45, 10, 45], points: 25, xp: 40, weekly_category: 'strength', intensity_tier: 'low', patterns: ['squat', 'hinge', 'h_push', 'h_pull'],
    segments: [wu('Hüft- & Schulterkreisen', 30),
      ...rounds(2, [w('Kniebeugen', 30), w('Glute Bridge', 30), w('Wand-/Knie-Liegestütze', 30), w('Prone W-Squeeze', 30)]),
      cd('Dehnung & Atmung', 30)] },
  { id: 'csw_10', track: 'combo_str_wt', duration: 10, title: 'Core & Haltung Recomp',
    description: 'Haltung, Gesäß, Core.',
    split: [45, 15, 40], points: 45, xp: 70, weekly_category: 'strength', intensity_tier: 'low', patterns: ['h_pull', 'hinge', 'core'],
    segments: [wu('Katze-Kuh + Armkreisen', 60),
      ...circuit(2, 40, 20, ['Bird Dog', 'Reverse Snow Angels', 'Glute Bridge March', 'Dead Bug']),
      cd("Child's Pose + tiefes Atmen", 60)] },
  { id: 'csw_20', track: 'combo_str_wt', duration: 20, title: 'Recomp-Zirkel: Große Muskeln',
    description: '3 Runden × 5 Verbundmuster, 45/15. Upgrade: Kurzhantel, Band.',
    split: [45, 15, 40], points: 75, xp: 120, weekly_category: 'strength', intensity_tier: 'moderate', patterns: ['squat', 'h_push', 'hinge', 'h_pull', 'core'],
    segments: [wu('RAMP-Warm-up', 180),
      ...circuit(3, 45, 15, ['Ausfallschritte im Wechsel', 'Liegestütze', 'Glute Bridge / Hip Thrust', 'Türtuch-Rudern / Prone Y-T-W', 'Bear-Hold / Plank-Taps'], 'Wechsel'),
      cd('Ganzkörper-Dehnung', 120)] },
  { id: 'csw_30', track: 'combo_str_wt', duration: 30, title: 'Strength-First Recomp (Supersätze)',
    description: 'Supersätze mit aktiven Geh-Pausen.',
    split: [45, 15, 40], points: 115, xp: 185, weekly_category: 'strength', intensity_tier: 'moderate', patterns: ['squat', 'hinge', 'h_push', 'h_pull', 'v_push', 'core'],
    segments: [wu('RAMP-Warm-up', 240),
      ...rounds(3, [w('Kniebeugen', 40), p(15), w('Single-Leg RDL / Hinge', 40), p(45, 'Gehen am Platz')]),
      ...rounds(3, [w('Liegestütze', 40), p(15), w('Rudern (Türtuch/Band/Prone Y-T-W)', 40), p(45, 'Gehen am Platz')]),
      p(60, 'Wechsel'),
      ...circuit(2, 45, 15, ['Pike Push-up', 'Side-Lying Leg Lift', 'Dead Bug', 'Side Plank']),
      cd('Stretching', 180)] },
  { id: 'csw_40', track: 'combo_str_wt', duration: 40, title: 'Ganzkörper-Recomp + Zone-2-Abschluss',
    description: 'Kraftblock, dann 12 Min. Zone 2.',
    split: [45, 15, 40], points: 150, xp: 250, weekly_category: 'strength', intensity_tier: 'moderate', patterns: ['squat', 'h_push', 'h_pull', 'hinge', 'v_push', 'core'],
    segments: [wu('RAMP-Warm-up', 240),
      ...circuit(1, 45, 45, ['Kniebeuge', 'Liegestütz', 'Türtuch-Rudern / Prone Y-T-W', 'Single-Leg RDL / Hinge', 'Pike Push-up', 'Dead Bug']),
      w('Aktives Gehen', 120),
      ...circuit(1, 45, 45, ['Kniebeuge', 'Liegestütz', 'Türtuch-Rudern / Prone Y-T-W', 'Single-Leg RDL / Hinge', 'Pike Push-up', 'Dead Bug']),
      w('Zügiges Gehen / Walking-Pad / Rad (Gesprächstempo)', 720),
      cd('Brust, Hüfte, Oberschenkel + Atmung', 240)] },

  // ---------------- combo_end_wt
  { id: 'cew_05', track: 'combo_end_wt', duration: 5, title: 'Tempo-Walk-Snack',
    description: 'Low-Impact-Pulsimpuls.',
    split: [5, 45, 50], points: 25, xp: 40, weekly_category: 'zone2', intensity_tier: 'low', patterns: [],
    segments: [wu('Lockeres Gehen + Schultern lockern', 30),
      ...rounds(4, [w('Sehr zügiges Gehen / Treppen', 45), p(15, 'Lockeres Gehen')]), cd('Auslockern', 30)] },
  { id: 'cew_10', track: 'combo_end_wt', duration: 10, title: 'Low-Impact Pulse-Flow',
    description: 'Gelenkschonend, wohnungstauglich.',
    split: [10, 45, 45], points: 45, xp: 70, weekly_category: 'zone2', intensity_tier: 'low', patterns: ['squat', 'core'],
    segments: [wu('Marschieren + Armkreisen', 60),
      ...circuit(2, 45, 15, ['Step-Jacks', 'Knieheben im Marsch', 'Kniebeuge zu Wadenheben', 'Standing Knee-to-Elbow Twist'], 'Lockeres Gehen'),
      cd('Waden-/Hüftdehnung', 60)] },
  { id: 'cew_20', track: 'combo_end_wt', duration: 20, title: 'Fat-Burn Tempo-Wechsel',
    description: 'Zone 2 mit kurzen Zone-3-Abschnitten.',
    split: [5, 45, 50], points: 75, xp: 120, weekly_category: 'zone2', intensity_tier: 'moderate', patterns: [],
    segments: [wu('Einwalken / leichtes Einradeln', 180),
      ...rounds(4, [w('Lockeres Gesprächstempo (Zone 2)', 150), w('Zügig, leicht außer Atem (Zone 3 / Steigung)', 60)]),
      cd('Ausgehen + Dehnung', 180)] },
  { id: 'cew_30', track: 'combo_end_wt', duration: 30, title: 'Micro-HIIT + Zone 2',
    description: 'Verbrauch ohne Appetit-Spitze.',
    split: [10, 45, 45], points: 110, xp: 180, weekly_category: 'zone2', intensity_tier: 'moderate', patterns: [],
    segments: [wu('Einwalken / leichtes Einlaufen / Radeln', 240), w('Zone 2 (60–70 % HFmax)', 960),
      ...rounds(6, [w('Deutlich zügig / hart', 20), p(40, 'Ganz locker')]), cd('Ausgehen + kurzes Dehnen', 240)] },
  { id: 'cew_40', track: 'combo_end_wt', duration: 40, title: 'Ausdauer-Shape Deluxe: Zone 2 + Core',
    description: '24 Min. Zone 2, dann Core-Finish.',
    split: [10, 45, 45], points: 145, xp: 245, weekly_category: 'zone2', intensity_tier: 'low', patterns: ['core', 'hinge'],
    segments: [wu('Einwalken / Einradeln', 240), w('Zone-2-Ausdauer (Walk, Incline, Jog oder Rad)', 1440),
      ...circuit(2, 40, 20, ['Dead Bug', 'Side Plank links', 'Side Plank rechts', 'Glute Bridge']),
      cd('Hüftbeuger, Hamstrings, Brustöffner', 240)] },
]

export interface DailyDef { id: string; kind: 'exercise' | 'goal'; title: string; fallback?: string; check: string; target?: number; split: Split }
export const DAILIES: DailyDef[] = [
  { id: 'daily_ex_01', kind: 'exercise', title: '20× Hampelmann', fallback: '20× Step-Jacks ohne Sprung', check: 'manual', split: [10, 70, 20] },
  { id: 'daily_ex_02', kind: 'exercise', title: '12× saubere Kniebeugen', fallback: 'An einem Stuhl aufstehen', check: 'manual', split: [70, 10, 20] },
  { id: 'daily_ex_03', kind: 'exercise', title: '10× Liegestütze', fallback: 'Wand, Tisch oder Knie', check: 'manual', split: [80, 0, 20] },
  { id: 'daily_ex_04', kind: 'exercise', title: '30 Sek. Plank', fallback: 'Auf den Knien', check: 'manual', split: [70, 0, 30] },
  { id: 'daily_ex_05', kind: 'exercise', title: '15× Glute Bridge (oben 2 Sek. halten)', check: 'manual', split: [70, 0, 30] },
  { id: 'daily_ex_06', kind: 'exercise', title: '12× Reverse Snow Angels (langsam, Bauchlage)', check: 'manual', split: [70, 0, 30] },
  { id: 'daily_ex_07', kind: 'exercise', title: '10× Katze-Kuh (ruhiges Tempo)', check: 'manual', split: [20, 10, 70] },
  { id: 'daily_ex_08', kind: 'exercise', title: '20× abwechselnd Knieheben im Stand (zügig)', check: 'manual', split: [10, 60, 30] },
  { id: 'daily_goal_01', kind: 'goal', title: '5.000 Schritte erreichen', check: 'steps', target: 5000, split: [0, 60, 40] },
  { id: 'daily_goal_02', kind: 'goal', title: '7.500 Schritte erreichen', check: 'steps', target: 7500, split: [0, 65, 35] },
  { id: 'daily_goal_03', kind: 'goal', title: 'Alle Mahlzeiten des Tages im Kalorientagebuch erfasst', check: 'calorie_log', split: [0, 0, 100] },
  { id: 'daily_goal_04', kind: 'goal', title: '10 Minuten am Stück spazieren gehen', check: 'manual', split: [0, 50, 50] },
  { id: 'daily_goal_05', kind: 'goal', title: 'Kalorienziel eingehalten', check: 'deficit', split: [0, 0, 100] },
  { id: 'daily_goal_06', kind: 'goal', title: '2 Liter Wasser getrunken', check: 'manual', split: [0, 0, 100] },
  { id: 'daily_goal_07', kind: 'goal', title: '30 aktive Bewegungsminuten', check: 'active_minutes', target: 30, split: [10, 55, 35] },
  { id: 'daily_goal_08', kind: 'goal', title: 'Proteinziel oder 1 große Portion Gemüse gegessen', check: 'manual', split: [20, 0, 80] },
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
  tier('track_strength', 'E', 1, 'Erste Prüfung', '5 Wand- oder Tisch-Liegestütze + 10 Kniebeugen + 15 Sek. Plank'),
  tier('track_strength', 'D', 2, 'Zweite Prüfung', '10 Knieliegestütze + 15 Kniebeugen + 30 Sek. Plank'),
  tier('track_strength', 'C', 3, 'Dritte Prüfung', '5 saubere Standard-Liegestütze + 45 Sek. Plank'),
  tier('track_strength', 'B', 4, 'Vierte Prüfung', '15 saubere Standard-Liegestütze + 60 Sek. Plank (oder 30 Sek. Dead Hang)'),
  tier('track_strength', 'A', 5, 'Fünfte Prüfung', '1 sauberer Klimmzug + 20 Liegestütze + 2 Min. Plank'),
  tier('track_strength', 'S', 6, 'Finale Prüfung', '5+ saubere Klimmzüge am Stück + 3 Min. Plank'),
  tier('track_endurance', 'E', 1, 'Erste Prüfung', '20 Min. zügiges Gehen / Walken'),
  tier('track_endurance', 'D', 2, 'Zweite Prüfung', '15 Min. Intervall (Gehen/Joggen) oder 2 km locker'),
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
  { type: 'reward', title: 'Rückenmassage (20 Min.)', description: 'Einlösbar nach Absprache.', manual_price: 300, sort: 20 },
] as const

export { splitJson }
