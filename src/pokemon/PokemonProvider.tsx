import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { levelFromXp } from '../engine/xp'
import { useAuth } from '../lib/auth'
import { useGame } from '../lib/game'
import { supabase } from '../lib/supabase'
import type { Rank, Species } from './meta'

/** Felder einer Art, die die Spieler-App braucht */
export type DexEntry = Pick<Species,
  'dex' | 'name_de' | 'genus_de' | 'flavor_de' | 'type1' | 'type2' | 'rank' | 'tracks' | 'active' | 'starter_family'
  | 'is_legendary' | 'is_mythical' | 'image_url' | 'image_shiny_url' | 'thumb_url' | 'cry_url' | 'cry_legacy_url'>
const DEX_COLS = 'dex,name_de,genus_de,flavor_de,type1,type2,rank,tracks,active,starter_family,is_legendary,is_mythical,image_url,image_shiny_url,thumb_url,cry_url,cry_legacy_url'

export interface MyPokemon {
  dex: number; best_rank: Rank; max_level: number; xp: number; caught_count: number; shiny_count: number
  show_shiny: boolean; nickname: string | null; level: number; has_shiny: boolean; first_caught_at: string
}
export interface Encounter { dex: number; shiny_chance: boolean }

/** Ergebnis eines Fangs aus complete_quest / pass_gate */
export interface CatchResult { dex: number; new: boolean; upgraded: boolean; shiny: boolean; rank: Rank; duplicate: boolean }
/** XP-Ergebnis für das kämpfende bzw. Main-Pokémon */
export interface FighterResult { dex: number; xp: number; level_before: number; level_after: number; max_level: number }

interface PokeCtx {
  ready: boolean
  species: Record<number, DexEntry>
  speciesList: DexEntry[]
  mine: Record<number, MyPokemon>
  /** track_id -> dex */
  team: Record<string, number>
  /** quest_id -> heutige Begegnung */
  encounters: Record<string, Encounter>
  refresh: () => Promise<void>
}

const Ctx = createContext<PokeCtx | null>(null)

let speciesPromise: Promise<DexEntry[]> | null = null
function loadSpecies(): Promise<DexEntry[]> {
  if (!speciesPromise) {
    speciesPromise = (async () => {
      const { data, error } = await supabase.from('pokemon_catalog').select(DEX_COLS).order('dex')
      if (error) {
        speciesPromise = null // später erneut versuchen
        return []
      }
      return (data ?? []) as DexEntry[]
    })()
  }
  return speciesPromise
}

export function PokemonProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth()
  const { progress } = useGame()
  const [speciesList, setSpeciesList] = useState<DexEntry[]>([])
  const [state, setState] = useState<Pick<PokeCtx, 'ready' | 'mine' | 'team' | 'encounters'>>({ ready: false, mine: {}, team: {}, encounters: {} })
  const isPlayer = profile?.role === 'player'

  useEffect(() => {
    void loadSpecies().then(setSpeciesList)
  }, [])

  const load = useCallback(async () => {
    if (!profile || !isPlayer) return
    void loadSpecies().then((l) => l.length > 0 && setSpeciesList(l))
    // today_encounters legt fehlende Startpartner an und würfelt die Begegnungen des Tages aus
    const enc = await supabase.rpc('today_encounters')
    const [mine, team] = await Promise.all([
      supabase.from('my_pokemon').select('*').eq('user_id', profile.id),
      supabase.from('user_team_slots').select('track_id, dex').eq('user_id', profile.id),
    ])
    setState({
      ready: true,
      encounters: (enc.data ?? {}) as Record<string, Encounter>,
      mine: Object.fromEntries(((mine.data ?? []) as MyPokemon[]).map((p) => [p.dex, p])),
      team: Object.fromEntries(((team.data ?? []) as { track_id: string; dex: number }[]).map((r) => [r.track_id, r.dex])),
    })
  }, [profile, isPlayer])

  // Nach jedem Neuladen des Spielstands (Quest, Daily, Rang) auch Pokémon neu laden
  useEffect(() => {
    void load()
  }, [load, progress])

  const species = useMemo(() => Object.fromEntries(speciesList.map((s) => [s.dex, s])), [speciesList])
  const value: PokeCtx = { ...state, species, speciesList, refresh: load }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function usePokemon(): PokeCtx {
  const v = useContext(Ctx)
  if (!v) throw new Error('usePokemon außerhalb von PokemonProvider')
  return v
}

/** Level-Info eines gefangenen Pokémon, gedeckelt am Höchstlevel */
export function pokeLevel(p: Pick<MyPokemon, 'xp' | 'max_level'>, exponent?: number) {
  const l = levelFromXp(p.xp, exponent)
  if (l.level >= p.max_level) return { ...l, level: p.max_level, progress: 1, atMax: true }
  return { ...l, atMax: false }
}
