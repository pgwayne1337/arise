import { useState } from 'react'
import { Button, Modal, ProgressBar } from '../components/ui'
import { useGame } from '../lib/game'
import { useSpeciesCry } from '../lib/sound'
import { supabase } from '../lib/supabase'
import { useTheme } from '../theme/ThemeProvider'
import { RANKS, TYPES, type Rank } from './meta'
import { TypeBackground } from './TypeBackground'
import { pokeLevel, usePokemon, type DexEntry, type MyPokemon } from './PokemonProvider'
import { speciesImage } from './sources'

/** Ab diesem Rang der Spielerin kann eine Art erscheinen (nächsthöherer Rang 10 %, Legendäre nur auf S) */
const minRank = (r: Rank): Rank => (r === 'S' ? 'S' : RANKS[Math.max(0, RANKS.indexOf(r) - 1)])

const RANK_COLOR: Record<string, string> = { E: '#94A3B8', D: '#22C55E', C: '#3B82F6', B: '#A855F7', A: '#F97316', S: '#EAB308' }

/** Pokémon-Bild: animiert (groß) oder Vorschaubild (klein), ganz sichtbar, optional als Silhouette */
export function PokeImg({ sp, size, shiny = false, thumb = false, silhouette = false, className = '' }: {
  sp: DexEntry; size: number; shiny?: boolean; thumb?: boolean; silhouette?: boolean; className?: string
}) {
  const src = thumb && !shiny && sp.thumb_url ? sp.thumb_url : speciesImage(sp, shiny)
  return (
    <img src={src} alt={silhouette ? 'Unbekanntes Pokémon' : sp.name_de} loading="lazy" draggable={false}
      className={`object-contain shrink-0 ${silhouette ? 'poke-silhouette' : ''} ${className}`} style={{ width: size, height: size }} />
  )
}

export function TypeBadges({ sp, small = false }: { sp: DexEntry; small?: boolean }) {
  return (
    <span className="inline-flex gap-1">
      {[sp.type1, sp.type2].filter((x): x is string => Boolean(x)).map((ty) => (
        <span key={ty} className={`rounded-full font-semibold text-white ${small ? 'text-[10px] px-1.5 py-0.5' : 'text-xs px-2 py-0.5'}`}
          style={{ background: TYPES[ty]?.color ?? '#888', textShadow: '0 1px 1px rgba(0,0,0,0.35)' }}>
          {TYPES[ty]?.de ?? ty}
        </span>
      ))}
    </span>
  )
}

export function RankBadge({ rank, small = false }: { rank: string; small?: boolean }) {
  return (
    <span className={`inline-flex items-center justify-center rounded-md font-display font-black text-white ${small ? 'text-[10px] w-4 h-4' : 'text-xs w-5 h-5'}`}
      style={{ background: RANK_COLOR[rank] ?? '#888' }} title={`Rang ${rank}`}>
      {rank}
    </span>
  )
}

/** Level und XP-Balken eines gefangenen Pokémon */
export function PokeLevelBar({ p }: { p: MyPokemon }) {
  const { config } = useGame()
  const l = pokeLevel(p, config?.xp_exponent)
  return (
    <div>
      <div className="flex justify-between text-xs text-muted tabular">
        <span>Lv. {l.level} / {p.max_level}</span>
        <span>{l.atMax ? 'Höchstlevel' : `${l.xpIntoLevel} / ${l.xpForNext} XP`}</span>
      </div>
      <div className="mt-1"><ProgressBar value={l.progress} /></div>
    </div>
  )
}

/** Bereiche, in denen eine Art fangbar ist (Anzeigename über das Theme) */
export function useCatchAreas() {
  const { tracks } = useGame()
  const { trackSubtitle, trackName } = useTheme()
  return (sp: DexEntry) => sp.starter_family
    ? ['Startpartner']
    : tracks.filter((tr) => sp.tracks.includes(tr.id)).map((tr) => trackSubtitle(tr.id) || trackName(tr.id))
}

/** Detailansicht einer Art im Spieler-Pokédex */
export function PokeDetail({ sp, onClose }: { sp: DexEntry; onClose: () => void }) {
  const { mine, team, refresh } = usePokemon()
  const { tracks } = useGame()
  const { trackSubtitle, trackName } = useTheme()
  const cry = useSpeciesCry()
  const areas = useCatchAreas()
  const p = mine[sp.dex]
  const [busy, setBusy] = useState(false)
  // Schnell-Zuweisung: Slots, deren Element zum Pokémon passt
  const slots = p ? tracks.filter((tr) => team[tr.id] && team[tr.id] !== sp.dex
    && (tr.element === sp.type1 || tr.element === sp.type2 || tr.partner_dex === sp.dex)) : []
  const inSlots = tracks.filter((tr) => team[tr.id] === sp.dex)

  async function assign(trackId: string) {
    setBusy(true)
    await supabase.rpc('set_team_slot', { p_track_id: trackId, p_dex: sp.dex })
    await refresh()
    setBusy(false)
  }

  async function toggleShiny() {
    if (!p) return
    setBusy(true)
    await supabase.rpc('set_show_shiny', { p_dex: sp.dex, p_show: !p.show_shiny })
    await refresh()
    setBusy(false)
  }

  const where = areas(sp)
  return (
    <Modal open title={p ? `#${String(sp.dex).padStart(3, '0')} ${sp.name_de}` : `#${String(sp.dex).padStart(3, '0')} ???`} onClose={onClose}>
      <div className="flex flex-col items-center">
        <TypeBackground element={p ? sp.type1 : 'normal'} isShiny={Boolean(p?.show_shiny)} className="w-full h-52 rounded-card">
          <button type="button" disabled={!p} onClick={() => cry(sp)} aria-label={`${sp.name_de} rufen`}
            className="w-full h-full flex items-end justify-center pb-3 transition-transform active:scale-95">
            <PokeImg sp={sp} size={170} shiny={Boolean(p?.show_shiny)} silhouette={!p} />
          </button>
        </TypeBackground>
        {p ? (
          <>
            <div className="flex items-center gap-2 mt-1">
              <TypeBadges sp={sp} />
              <RankBadge rank={p.best_rank} />
              {p.show_shiny && <span className="text-xs font-bold text-amber-600">Schillernd</span>}
            </div>
            <p className="text-sm text-muted mt-1">{sp.genus_de}</p>
          </>
        ) : (
          <p className="text-sm text-muted mt-1">Noch nicht gefangen</p>
        )}
      </div>
      {p && (
        <div className="mt-3 space-y-3">
          <PokeLevelBar p={p} />
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div className="rounded-lg bg-bg p-2"><p className="text-xs text-muted">Gefangen</p><p className="font-bold tabular">{p.caught_count}×</p></div>
            <div className="rounded-lg bg-bg p-2"><p className="text-xs text-muted">Schillernd</p><p className="font-bold tabular">{p.shiny_count}×</p></div>
          </div>
          {sp.flavor_de && <p className="text-sm">{sp.flavor_de}</p>}
          {inSlots.length > 0 && <p className="text-xs font-semibold text-primary">Im Team: {inSlots.map((tr) => trackSubtitle(tr.id) || trackName(tr.id)).join(', ')}</p>}
          {slots.map((tr) => (
            <Button key={tr.id} variant="ghost" className="w-full text-sm py-2" disabled={busy} onClick={() => assign(tr.id)}>
              Als Kämpfer einsetzen: {trackSubtitle(tr.id) || trackName(tr.id)}
            </Button>
          ))}
        </div>
      )}
      <p className="text-xs text-muted mt-3">
        {where.length ? `Fangbar: ${where.join(', ')}` : 'In keinem Bereich fangbar'}
        {!p && !sp.starter_family && where.length > 0 && ` · erscheint ab Rang ${minRank(sp.rank)}, am häufigsten auf Rang ${sp.rank}`}
      </p>
      <div className="flex gap-2 mt-4">
        {p?.has_shiny && (
          <Button variant="ghost" className="flex-1" disabled={busy} onClick={toggleShiny}>
            {p.show_shiny ? 'Normal zeigen' : 'Schillernd zeigen'}
          </Button>
        )}
        <Button className="flex-1" onClick={onClose}>Schließen</Button>
      </div>
    </Modal>
  )
}
