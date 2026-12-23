/** Pokémon-Typen: deutscher Name und Farbe (für Badges) */
export const TYPES: Record<string, { de: string; color: string }> = {
  normal: { de: 'Normal', color: '#9FA19F' }, fire: { de: 'Feuer', color: '#E62829' }, water: { de: 'Wasser', color: '#2980EF' },
  grass: { de: 'Pflanze', color: '#3FA129' }, electric: { de: 'Elektro', color: '#FAC000' }, ice: { de: 'Eis', color: '#3DCEF3' },
  fighting: { de: 'Kampf', color: '#FF8000' }, poison: { de: 'Gift', color: '#9141CB' }, ground: { de: 'Boden', color: '#915121' },
  flying: { de: 'Flug', color: '#81B9EF' }, psychic: { de: 'Psycho', color: '#EF4179' }, bug: { de: 'Käfer', color: '#91A119' },
  rock: { de: 'Gestein', color: '#AFA981' }, ghost: { de: 'Geist', color: '#704170' }, dragon: { de: 'Drache', color: '#5060E1' },
  dark: { de: 'Unlicht', color: '#624D4E' }, steel: { de: 'Stahl', color: '#60A1B8' }, fairy: { de: 'Fee', color: '#EF70EF' },
}
export const TYPE_KEYS = Object.keys(TYPES)

export const RANKS = ['E', 'D', 'C', 'B', 'A', 'S'] as const
export type Rank = (typeof RANKS)[number]

/** Höchstlevel eines gefangenen Pokémon nach Rang beim Fang (Plan v3.0) */
export const MAX_LEVEL: Record<Rank, number> = { E: 20, D: 35, C: 50, B: 65, A: 80, S: 100 }

/** Angriffselement je Bereich (bestimmt, was dort fangbar ist), Reihenfolge = Anzeige */
export const TRACK_ELEMENT: Record<string, string> = {
  track_strength: 'dark',
  track_core: 'ice',
  track_weightloss: 'fire',
  track_endurance: 'water',
  track_speed: 'electric',
  track_outdoor: 'grass',
  track_yoga: 'psychic',
  track_dance: 'fairy',
  combo_str_spd: 'fighting',
  combo_str_core: 'ground',
  combo_str_end: 'steel',
  combo_str_wt: 'dragon',
  combo_spd_wt: 'flying',
  combo_wt_core: 'poison',
  combo_out_end: 'rock',
  combo_yog_core: 'bug',
  combo_yog_end: 'ghost',
  combo_out_dnc: 'normal',
}
export const TRACK_IDS = Object.keys(TRACK_ELEMENT)

export interface Species {
  dex: number; slug: string; name_de: string; name_en: string; genus_de: string; flavor_de: string
  type1: string; type2: string | null; generation: number; is_legendary: boolean; is_mythical: boolean; is_baby: boolean
  capture_rate: number; bst: number; stats: Record<'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe', number>
  height_dm: number | null; weight_hg: number | null; color: string | null
  evolution_chain_id: number | null; evolves_from: number | null; evolves_into: number[]; stage: number
  region_dex: string | null; starter_family: boolean
  auto_rank: Rank; auto_tracks: string[]; rank_override: Rank | null; tracks_override: string[] | null
  active: boolean; gm_notes: string
  sprite_url: string | null; sprite_shiny_url: string | null; sprite_source: string | null; thumb_url: string | null; cry_url: string | null; cry_legacy_url: string | null
  custom_sprite_url: string | null; custom_sprite_shiny_url: string | null
  rank: Rank; tracks: string[]; image_url: string | null; image_shiny_url: string | null
}
