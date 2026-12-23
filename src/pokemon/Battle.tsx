import { useAuth } from '../lib/auth'
import { useSpeciesCry } from '../lib/sound'
import type { Quest } from '../lib/types'
import { Card } from '../components/ui'
import { usePokemon, type DexEntry, type Encounter, type MyPokemon } from './PokemonProvider'
import { PokeImg, TypeBadges } from './ui'

export interface Battle { enc?: Encounter; wild?: DexEntry; owned?: MyPokemon; fighter?: DexEntry; fighterMon?: MyPokemon }

/** Begegnung und kämpfendes Pokémon einer Quest (Team-Slot des Quest-Bereichs, sonst Main) */
export function useBattle(quest: Quest | null): Battle {
  const { encounters, species, mine, team } = usePokemon()
  const { profile } = useAuth()
  const enc = quest ? encounters[quest.id] : undefined
  const dex = team[quest?.recommended_track_ids?.[0] ?? ''] ?? (profile?.primary_track_id ? team[profile.primary_track_id] : undefined)
  return {
    enc, wild: enc && species[enc.dex], owned: enc && mine[enc.dex],
    fighter: dex ? species[dex] : undefined, fighterMon: dex ? mine[dex] : undefined,
  }
}

/** Kleines Duell für Listen: links kämpft, rechts wird gefangen */
export function BattleThumbs({ battle: { wild, fighter, fighterMon } }: { battle: Battle }) {
  if (!wild) return null
  return (
    <div className="flex items-center gap-1 shrink-0">
      {fighter && (
        <>
          <PokeImg sp={fighter} size={44} thumb shiny={Boolean(fighterMon?.show_shiny)} />
          <span className="text-[10px] font-bold text-muted">vs.</span>
        </>
      )}
      <PokeImg sp={wild} size={44} thumb />
    </div>
  )
}

/** Großes Duell für die Quest-Übersicht */
export function BattleCard({ battle: { enc, wild, owned, fighter, fighterMon } }: { battle: Battle }) {
  const cry = useSpeciesCry()
  if (!wild) return null
  const side = (sp: DexEntry, label: string, shiny: boolean) => (
    <div className="flex-1 min-w-0 flex flex-col items-center text-center">
      <p className="text-xs uppercase tracking-wide text-muted">{label}</p>
      <button type="button" onClick={() => cry(sp)} aria-label={`${sp.name_de} rufen`} className="transition-transform active:scale-95">
        <PokeImg sp={sp} size={104} shiny={shiny} />
      </button>
      <p className="font-display text-base font-bold leading-tight mt-1">{sp.name_de}</p>
      <span className="mt-1"><TypeBadges sp={sp} small /></span>
    </div>
  )
  return (
    <Card className="mt-4">
      <div className="flex items-center gap-2">
        {fighter && (
          <>
            {side(fighter, 'Dein Pokémon', Boolean(fighterMon?.show_shiny))}
            <span className="font-display text-xl font-black text-muted shrink-0">vs.</span>
          </>
        )}
        {side(wild, 'Wildes Pokémon', false)}
      </div>
      <div className="mt-3 pt-3 border-t border-line text-sm">
        <p>
          Seltenheit {wild.rank} · {owned ? <span className="text-muted">Schon gefangen ({owned.caught_count}×)</span> : <span className="font-bold text-primary">Neu im Pokédex</span>}
          {enc?.shiny_chance && <span className="text-amber-600 font-semibold"> · Shiny-Chance 10 %</span>}
        </p>
        <p className="text-muted mt-1">Schaffst du das Training, fängst du {wild.name_de}.</p>
        {fighter && <p className="text-muted mt-1">{fighter.name_de}{fighterMon && ` (Lv. ${fighterMon.level}/${fighterMon.max_level})`} kämpft und bekommt die XP.</p>}
      </div>
    </Card>
  )
}
