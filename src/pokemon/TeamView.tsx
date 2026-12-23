import { useState } from 'react'
import { Button, Card, ErrorText, Modal, SectionTitle } from '../components/ui'
import { useAuth } from '../lib/auth'
import { errorMessage } from '../lib/errors'
import { useGame } from '../lib/game'
import { isTrackUnlocked } from '../lib/selectors'
import { useSpeciesCry } from '../lib/sound'
import { supabase } from '../lib/supabase'
import type { Track } from '../lib/types'
import { useUnlockHint } from '../lib/useUnlockHint'
import { useTheme } from '../theme/ThemeProvider'
import { TYPES } from './meta'
import { usePokemon } from './PokemonProvider'
import { TypeBackground } from './TypeBackground'
import { PokeImg, PokeLevelBar, RankBadge, TypeBadges } from './ui'

/** Team: ein Slot je freigeschaltetem Bereich. Der Slot des Hauptfokus ist das Main-Pokémon. */
export function TeamView() {
  const { profile, updateProfile } = useAuth()
  const { tracks, progress } = useGame()
  const unlockHint = useUnlockHint()
  const { trackName, trackColor } = useTheme()
  const { team, mine, species } = usePokemon()
  const cry = useSpeciesCry()
  const [swap, setSwap] = useState<Track | null>(null)

  const slots = tracks.filter((tr) => team[tr.id])
  const locked = tracks.filter((tr) => !team[tr.id] && !isTrackUnlocked(tr, progress))
  if (slots.length === 0) return <p className="text-muted mt-4">Dein Team wird geladen …</p>

  return (
    <div className="space-y-2 mt-3">
      <p className="text-sm text-muted">Jeder Bereich hat einen Kämpfer. Er bekommt die XP aus den Trainings dieses Bereichs, das Main-Pokémon zusätzlich die XP der Tagesaufgaben.</p>
      {slots.map((tr) => {
        const p = mine[team[tr.id]]
        const sp = species[team[tr.id]]
        const isMain = profile?.primary_track_id === tr.id
        if (!p || !sp) return null
        return (
          <Card key={tr.id} className={isMain ? 'border-primary border-2' : ''}>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wide" style={{ color: trackColor(tr.id) }}>{trackName(tr.id)}</span>
              {isMain ? <span className="font-bold text-primary">MAIN</span> : (
                <button className="text-primary font-semibold" onClick={() => void updateProfile({ primary_track_id: tr.id })}>Als Main</button>
              )}
            </div>
            <div className="flex items-center gap-3 mt-2">
              <TypeBackground element={sp.type1} isShiny={p.show_shiny} className="shrink-0 rounded-card w-24 h-24">
                <button type="button" onClick={() => cry(sp)} aria-label={`${sp.name_de} rufen`}
                  className="w-full h-full flex items-end justify-center pb-1.5 transition-transform active:scale-90">
                  <PokeImg sp={sp} size={78} shiny={p.show_shiny} />
                </button>
              </TypeBackground>
              <div className="flex-1 min-w-0">
                <p className="font-display font-bold text-lg flex items-center gap-2">{sp.name_de} <RankBadge rank={p.best_rank} small /></p>
                <TypeBadges sp={sp} small />
                <div className="mt-2"><PokeLevelBar p={p} /></div>
              </div>
            </div>
            <Button variant="ghost" className="w-full mt-3 text-sm py-2" onClick={() => setSwap(tr)}>Kämpfer tauschen</Button>
          </Card>
        )
      })}
      {locked.length > 0 && (
        <>
          <SectionTitle>Weitere Plätze</SectionTitle>
          <p className="text-sm text-muted">Zu jeder Kombi bekommst du beim Freischalten einen neuen Partner geschenkt.</p>
          {locked.map((tr) => {
            const sp = tr.partner_dex ? species[tr.partner_dex] : undefined
            return (
              <Card key={tr.id} className="flex items-center gap-3">
                {sp && <PokeImg sp={sp} size={48} thumb silhouette />}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold">{trackName(tr.id)}</p>
                  <p className="text-xs text-muted">Ab {unlockHint(tr)}</p>
                </div>
              </Card>
            )
          })}
        </>
      )}
      {swap && <SwapDialog track={swap} onClose={() => setSwap(null)} />}
    </div>
  )
}

function SwapDialog({ track, onClose }: { track: Track; onClose: () => void }) {
  const { trackName } = useTheme()
  const { mine, species, team, refresh } = usePokemon()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const el = track.element ?? ''

  // Passend: Pokémon vom Element des Bereichs oder der Startpartner des Bereichs
  const options = Object.values(mine)
    .filter((p) => {
      const sp = species[p.dex]
      return sp && (sp.type1 === el || sp.type2 === el || p.dex === track.partner_dex)
    })
    .sort((a, b) => b.level - a.level || b.max_level - a.max_level)

  async function pick(dex: number) {
    setBusy(true)
    setError('')
    const { error } = await supabase.rpc('set_team_slot', { p_track_id: track.id, p_dex: dex })
    if (error) {
      setBusy(false)
      return setError(errorMessage(error))
    }
    await refresh()
    setBusy(false)
    onClose()
  }

  return (
    <Modal open title={`Kämpfer: ${trackName(track.id)}`} onClose={onClose}>
      <p className="text-sm text-muted mb-2">Hier passen Pokémon vom Typ {TYPES[el]?.de ?? el}.</p>
      <div className="max-h-[55vh] overflow-y-auto -mx-1">
        {options.map((p) => {
          const sp = species[p.dex]
          const current = team[track.id] === p.dex
          return (
            <button key={p.dex} disabled={busy || current} onClick={() => pick(p.dex)}
              className={`w-full flex items-center gap-3 p-2 rounded-lg text-left ${current ? 'bg-bg' : 'active:bg-bg'}`}>
              <PokeImg sp={sp} size={44} thumb shiny={false} />
              <div className="flex-1 min-w-0">
                <p className="font-semibold flex items-center gap-1.5">{sp.name_de} <RankBadge rank={p.best_rank} small /></p>
                <p className="text-xs text-muted tabular">Lv. {p.level} / {p.max_level}</p>
              </div>
              {current && <span className="text-xs font-bold text-primary">Aktiv</span>}
            </button>
          )
        })}
        {options.length <= 1 && <p className="text-sm text-muted p-2">Fang weitere {TYPES[el]?.de ?? el}-Pokémon, um hier tauschen zu können.</p>}
      </div>
      <ErrorText>{error}</ErrorText>
      <Button variant="ghost" className="w-full mt-3" onClick={onClose}>Schließen</Button>
    </Modal>
  )
}
