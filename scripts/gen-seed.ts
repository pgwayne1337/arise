// Erzeugt supabase/seed.sql aus content/catalog.ts. Idempotent (upsert), überschreibt keine Shop-Änderungen.
import { readFileSync, writeFileSync } from 'node:fs'
import { AREAS, DAILIES, MISSIONS, QUESTS as BASE_QUESTS, QUEST_REWARD, SHOP, TIERS, TRACKS, splitJson, type Split } from '../content/catalog.ts'
import { VIDEO_QUESTS } from '../content/videos.ts'
import { EXERCISES } from '../content/exercises.ts'

const QUESTS = [...BASE_QUESTS, ...VIDEO_QUESTS]

interface Species { dex: number; [k: string]: unknown }
const POKEMON: Species[] = JSON.parse(readFileSync(new URL('../content/pokemon.json', import.meta.url), 'utf8'))

const q = (v: unknown): string => {
  if (v === null || v === undefined) return 'null'
  if (typeof v === 'number') return String(v)
  if (typeof v === 'boolean') return v ? 'true' : 'false'
  if (Array.isArray(v)) return `array[${v.map(q).join(',')}]::text[]`
  if (typeof v === 'object') return `${q(JSON.stringify(v))}::jsonb`
  return `'${String(v).replace(/'/g, "''")}'`
}

const qj = (v: unknown): string => `${q(JSON.stringify(v))}::jsonb`

const errors: string[] = []
const sum = (split: Split) => Object.values(split).reduce((a, b) => a + b, 0)
for (const key of ['id', 'video'] as const) {
  const seen = new Set<string>()
  for (const x of QUESTS) {
    const v = x[key]
    if (v && seen.has(v)) errors.push(`Quest-${key} doppelt: ${v}`)
    if (v) seen.add(v)
  }
}
for (const quest of QUESTS) {
  if (quest.video && !/^[A-Za-z0-9_-]{11}$/.test(quest.video)) errors.push(`${quest.id}: ungültige Video-ID`)
  const total = quest.segments.reduce((s, x) => s + x.seconds, 0)
  if (total !== quest.duration * 60) errors.push(`${quest.id}: ${total}s statt ${quest.duration * 60}s`)
  if (!QUEST_REWARD[quest.duration]) errors.push(`${quest.id}: keine Belohnung für ${quest.duration} Min.`)
  if (sum(quest.split) !== 100) errors.push(`${quest.id}: Split ≠ 100`)
  const track = TRACKS.find((t) => t.id === quest.track)
  if (!track) errors.push(`${quest.id}: unbekannter Bereich ${quest.track}`)
  // Kombi-Trainings müssen auf beide Startbereiche einzahlen
  else if (track.requires.some((r) => (quest.split[r] ?? 0) < 30)) errors.push(`${quest.id}: Split passt nicht zur Kombi`)
  else if (track.category === 'base' && Object.values(splitJson(quest.split)).some((v) => v > (splitJson(quest.split)[track.id] ?? 0))) errors.push(`${quest.id}: Hauptanteil liegt nicht im Bereich`)
}
for (const t of TRACKS) {
  const n = QUESTS.filter((x) => x.track === t.id && (x.minTier ?? 'E') === 'E').length
  if (n < (t.category === 'base' ? 5 : 3)) errors.push(`${t.id}: nur ${n} Trainings für Rang E`)
}
for (const m of MISSIONS) if (sum(m.split) !== 100) errors.push(`${m.id}: Split ≠ 100`)
for (const d of DAILIES) if (sum(d.split) !== 100) errors.push(`${d.id}: Split ≠ 100`)
// Segment-Bezeichnung -> Übungs-IDs
const byLabel = new Map<string, string[]>()
for (const ex of EXERCISES) for (const l of ex.labels) byLabel.set(l, [...(byLabel.get(l) ?? []), ex.id])
const unmatched = new Set<string>()
const questsWithExercises = QUESTS.map((x) => ({
  ...x,
  segments: x.segments.map((sg) => {
    const ids = byLabel.get(sg.label)
    if (!ids && sg.kind === 'work' && !x.video) unmatched.add(sg.label)
    return ids ? { ...sg, exercises: ids } : sg
  }),
}))
if (unmatched.size) console.warn(`Ohne Anleitung: ${[...unmatched].join(', ')}`)
const ids = new Set<string>()
for (const ex of EXERCISES) {
  if (ids.has(ex.id)) errors.push(`Übung doppelt: ${ex.id}`)
  ids.add(ex.id)
}

if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}

const out: string[] = ['-- Automatisch erzeugt von scripts/gen-seed.ts – nicht von Hand bearbeiten.', 'begin;']

TRACKS.forEach((t, i) => {
  out.push(`insert into tracks (id, category, is_hidden, sort_order, unlock_requires, unlock_level, element, partner_dex) values (${q(t.id)}, ${q(t.category)}, ${q(t.category === 'combo')}, ${i + 1}, ${q(t.requires.map((r) => AREAS[r]))}, ${q(t.unlockLevel)}, ${q(t.element)}, ${t.partnerDex})
  on conflict (id) do update set category = excluded.category, is_hidden = excluded.is_hidden, sort_order = excluded.sort_order, unlock_requires = excluded.unlock_requires,
    unlock_level = excluded.unlock_level, element = excluded.element, partner_dex = excluded.partner_dex;`)
})
for (const t of TIERS) {
  out.push(`insert into track_tiers (track_id, tier_code, rank_order, min_level, gate_title, gate_description, metric_type, reward_points)
  values (${q(t.track)}, ${q(t.tier)}, ${t.order}, ${t.minLevel}, ${q(t.title)}, ${q(t.description)}, ${q(t.metric)}, ${t.reward})
  on conflict (track_id, tier_code) do update set rank_order = excluded.rank_order, min_level = excluded.min_level, gate_title = excluded.gate_title,
    gate_description = excluded.gate_description, metric_type = excluded.metric_type, reward_points = excluded.reward_points;`)
}
for (const d of DAILIES) {
  out.push(`insert into daily_quests (id, kind, title, fallback, check_source, target_value, track_xp_splits_json)
  values (${q(d.id)}, ${q(d.kind)}, ${q(d.title)}, ${q(d.fallback ?? null)}, ${q(d.check)}, ${q(d.target ?? null)}, ${q(splitJson(d.split))})
  on conflict (id) do update set kind = excluded.kind, title = excluded.title, fallback = excluded.fallback, check_source = excluded.check_source,
    target_value = excluded.target_value, track_xp_splits_json = excluded.track_xp_splits_json;`)
}
MISSIONS.forEach((m, i) => {
  out.push(`insert into missions (id, category, kind, title, description, target, window_days, base_points, total_xp, track_xp_splits_json, sort_order)
  values (${q(m.id)}, ${q(m.category)}, ${q(m.kind)}, ${q(m.title)}, ${q(m.description)}, ${m.target}, ${m.days}, ${m.points}, ${m.xp}, ${q(splitJson(m.split))}, ${i + 1})
  on conflict (id) do update set category = excluded.category, kind = excluded.kind, title = excluded.title, description = excluded.description,
    target = excluded.target, window_days = excluded.window_days, base_points = excluded.base_points, total_xp = excluded.total_xp,
    track_xp_splits_json = excluded.track_xp_splits_json, sort_order = excluded.sort_order;`)
})
for (const ex of EXERCISES) {
  out.push(`insert into exercises (id, name, steps, mistake, easier, image_urls, image_optional, video_url) values (${q(ex.id)}, ${q(ex.name)}, ${q(ex.steps)}, ${q(ex.mistake)}, ${q(ex.easier ?? null)}, ${q(ex.images ?? [])}, ${q(Boolean(ex.imageOptional))}, ${q(ex.video ?? null)})
  on conflict (id) do update set name = excluded.name, steps = excluded.steps, mistake = excluded.mistake, easier = excluded.easier, image_urls = excluded.image_urls, image_optional = excluded.image_optional,
    video_url = coalesce(exercises.video_url, excluded.video_url), updated_at = now();`)
}
const reward = (x: { duration: number; effort?: number }, k: 'points' | 'xp') => Math.round((QUEST_REWARD[x.duration][k] * (x.effort ?? 1)) / 5) * 5
// approval bleibt beim Seed unberührt: neue Trainings sind offen, der GM gibt sie frei
for (const x of questsWithExercises) {
  out.push(`insert into quests (id, title, description, est_duration_min, segments_json, track_xp_splits_json, total_xp, base_points, min_tier_code,
    weekly_category, intensity_tier, movement_patterns, recommended_track_ids, video_id, needs_check)
  values (${q(x.id)}, ${q(x.title)}, ${q(x.description)}, ${x.duration}, ${qj(x.segments)}, ${q(splitJson(x.split))}, ${reward(x, 'xp')}, ${reward(x, 'points')}, ${q(x.minTier ?? 'E')},
    ${q(x.weekly_category)}, ${q(x.intensity_tier)}, ${q(x.patterns)}, ${q([x.track])}, ${q(x.video ?? null)}, ${q(Boolean(x.review))})
  on conflict (id) do update set title = excluded.title, description = excluded.description, est_duration_min = excluded.est_duration_min,
    segments_json = excluded.segments_json, track_xp_splits_json = excluded.track_xp_splits_json, total_xp = excluded.total_xp,
    base_points = excluded.base_points, min_tier_code = coalesce(quests.rank_override, excluded.min_tier_code), weekly_category = excluded.weekly_category, intensity_tier = excluded.intensity_tier,
    movement_patterns = excluded.movement_patterns, recommended_track_ids = excluded.recommended_track_ids, video_id = excluded.video_id, needs_check = excluded.needs_check;`)
}
// Pokémon-Stammdaten: nur Quellfelder aktualisieren, GM-Felder und Bilder bleiben unberührt
const SPECIES_COLS = ['dex', 'slug', 'name_de', 'name_en', 'genus_de', 'flavor_de', 'type1', 'type2', 'generation', 'is_legendary', 'is_mythical',
  'is_baby', 'capture_rate', 'bst', 'stats', 'height_dm', 'weight_hg', 'color', 'evolution_chain_id', 'evolves_from', 'evolves_into', 'stage',
  'region_dex', 'starter_family', 'auto_rank', 'auto_tracks']
const qa = (v: unknown, col: string) => (col === 'evolves_into' ? `array[${(v as number[]).join(',')}]::int[]` : q(v))
for (const p of POKEMON) {
  out.push(`insert into pokemon_species (${SPECIES_COLS.join(', ')}) values (${SPECIES_COLS.map((c) => qa(p[c], c)).join(', ')})
  on conflict (dex) do update set ${SPECIES_COLS.slice(1).map((c) => `${c} = excluded.${c}`).join(', ')}, updated_at = now();`)
}
// Shop nur anlegen, wenn noch leer (der GM pflegt ihn danach selbst)
out.push('do $$ begin if not exists (select 1 from shop_items) then')
for (const s of SHOP) {
  const r = s as Record<string, unknown>
  out.push(`  insert into shop_items (type, title, description, calories, prep_time_min, ingredients, manual_price, system_key, sort_order)
  values (${q(s.type)}, ${q(s.title)}, ${q(s.description)}, ${q(r.calories ?? null)}, ${q(r.prep ?? null)}, ${q(r.ingredients ?? null)}, ${q(r.manual_price ?? null)}, ${q(r.system_key ?? null)}, ${s.sort});`)
}
out.push('end if; end $$;')
out.push('commit;', '')

writeFileSync(new URL('../supabase/seed.sql', import.meta.url), out.join('\n'))
console.log(`seed.sql: ${EXERCISES.length} Übungen, ${QUESTS.length} Quests, ${DAILIES.length} Dailies, ${MISSIONS.length} Aufträge, ${TIERS.length} Ränge, ${POKEMON.length} Pokémon`)
