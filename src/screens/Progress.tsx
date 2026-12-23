import { useState } from 'react'
import { TierBadge } from '../components/Emblems'
import { RewardModal, type Reward } from '../components/RewardModal'
import { Button, Card, ErrorText, Modal, ProgressBar, SectionTitle, TrackAvatar } from '../components/ui'
import { useAuth } from '../lib/auth'
import { errorMessage } from '../lib/errors'
import { useGame } from '../lib/game'
import { useCry } from '../lib/sound'
import { useUnlockHint } from '../lib/useUnlockHint'
import { isTrackUnlocked, trackLevel } from '../lib/selectors'
import { supabase } from '../lib/supabase'
import type { Track, TrackTier } from '../lib/types'
import { PlayerDex } from '../pokemon/PlayerDex'
import { usePokemon, type CatchResult } from '../pokemon/PokemonProvider'
import { TeamView } from '../pokemon/TeamView'
import { useTheme } from '../theme/ThemeProvider'

export function Progress() {
  const { profile, updateProfile } = useAuth()
  const game = useGame()
  const { t, trackName, trackSubtitle, trackColor, theme } = useTheme()
  const cry = useCry()
  const [gate, setGate] = useState<{ track: Track; tier: TrackTier } | null>(null)
  const [error, setError] = useState('')
  const [gateReward, setGateReward] = useState<{ reward: Reward; title: string } | null>(null)
  const [view, setView] = useState<'team' | 'dex' | 'areas'>('team')

  async function passGate() {
    if (!gate) return
    setError('')
    const { data, error } = await supabase.rpc('pass_gate', { p_track_id: gate.track.id })
    if (error) return setError(errorMessage(error))
    const r = data as { tier: string; points: number; catch: CatchResult | null }
    // Mit Fang spielt die Fang-Sequenz den Ruf
    if (!r.catch) cry(gate.track.id)
    setGate(null)
    setGateReward({ title: `${t('boss_gate_pass')}: ${theme.tierNames[r.tier]}`, reward: { points: r.points, xp: {}, catch: r.catch } })
    void game.refresh()
  }

  const unlockHint = useUnlockHint()
  const { species } = usePokemon()

  return (
    <div>
      <h1 className="font-display text-2xl font-black mb-2">{t('tab_progress')}</h1>
      <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-surface border border-line">
        {([['team', 'Team'], ['dex', 'Pokédex'], ['areas', 'Bereiche']] as const).map(([k, label]) => (
          <button key={k} onClick={() => setView(k)}
            className={`py-1.5 rounded-full text-sm font-semibold ${view === k ? 'bg-primary text-on-primary' : 'text-fg'}`}>{label}</button>
        ))}
      </div>
      {view === 'team' && <TeamView />}
      {view === 'dex' && <PlayerDex />}

      {view === 'areas' && (['base', 'combo'] as const).map((cat) => (
        <div key={cat}>
          <SectionTitle>{cat === 'base' ? 'Startbereiche' : 'Kombis zum Freischalten'}</SectionTitle>
          {game.tracks.filter((tr) => tr.category === cat).map((tr) => {
            const unlocked = isTrackUnlocked(tr, game.progress)
            const lvl = trackLevel(game.progress, tr.id, game.config?.xp_exponent)
            const tiers = game.tiers.filter((x) => x.track_id === tr.id)
            const currentOrder = tiers.find((x) => x.tier_code === lvl.tier)?.rank_order ?? 0
            const nextTier = tiers.find((x) => x.rank_order === currentOrder + 1)
            const isMain = profile?.primary_track_id === tr.id

            if (!unlocked) {
              return (
                <Card key={tr.id} className="mb-2 flex items-center gap-3">
                  <TrackAvatar name="?" color="#94A3B8" hidden />
                  <div className="flex-1">
                    <p className="font-display font-bold">{trackName(tr.id)}</p>
                    <p className="text-xs text-muted">
                      Ab {unlockHint(tr)}
                    </p>
                  </div>
                </Card>
              )
            }

            return (
              <Card key={tr.id} className={`mb-2 ${isMain ? 'border-primary border-2' : ''}`}>
                <div className="flex items-center gap-3">
                  <TrackAvatar name={trackName(tr.id)} color={trackColor(tr.id)} image={game.assets[tr.id] ?? (tr.partner_dex ? species[tr.partner_dex]?.thumb_url : null) ?? undefined} trackId={tr.id} />
                  <div className="flex-1">
                    <p className="font-display font-bold">{trackName(tr.id)}</p>
                    <p className="text-xs text-muted">{trackSubtitle(tr.id)}</p>
                  </div>
                  {isMain ? (
                    <span className="text-xs font-bold text-primary">MAIN</span>
                  ) : (
                    <Button variant="ghost" className="text-xs px-3 py-1.5" onClick={() => void updateProfile({ primary_track_id: tr.id })}>Als Main</Button>
                  )}
                </div>
                <div className="mt-3 flex justify-between text-sm">
                  <span>Level {lvl.level}</span>
                  <span className="text-muted">{theme.tierNames[lvl.tier]}</span>
                </div>
                <div className="mt-1"><ProgressBar value={lvl.progress} color={trackColor(tr.id)} /></div>
                {tiers.length > 0 && (
                  <div className="flex gap-1.5 mt-3">
                    {tiers.map((x) => <TierBadge key={x.tier_code} tier={x.tier_code} earned={x.rank_order <= currentOrder} size={30} />)}
                  </div>
                )}
                {nextTier ? (
                  <div className="mt-3 p-3 rounded-lg bg-bg">
                    <p className="text-xs uppercase text-muted">{t('boss_gate')} · {theme.tierNames[nextTier.tier_code]}</p>
                    <p className="text-sm mt-1">{nextTier.gate_description}</p>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs text-muted">ab Level {nextTier.min_level} · +{nextTier.reward_points} {t('currency_short')}</span>
                      <Button className="text-sm px-3 py-1.5" disabled={lvl.level < nextTier.min_level} onClick={() => setGate({ track: tr, tier: nextTier })}>
                        {lvl.level < nextTier.min_level ? 'Noch gesperrt' : 'Bereit für Prüfung'}
                      </Button>
                    </div>
                  </div>
                ) : tiers.length === 0 ? (
                  <p className="text-xs text-muted mt-3">Hier zählt der niedrigere Rang aus {tr.unlock_requires.map((id) => trackName(id)).join(' und ')}.</p>
                ) : (
                  <p className="text-xs text-muted mt-3">Alle {t('tier')} gesammelt.</p>
                )}
              </Card>
            )
          })}
        </div>
      ))}

      <RewardModal reward={gateReward?.reward ?? null} title={gateReward?.title} onClose={() => setGateReward(null)} />
      <Modal open={Boolean(gate)} title={`${t('boss_gate')}: ${gate ? theme.tierNames[gate.tier.tier_code] : ''}`} onClose={() => setGate(null)}>
        <p>{gate?.tier.gate_description}</p>
        <p className="text-sm text-muted mt-2">Bestätige nur, wenn du es wirklich geschafft hast.</p>
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2 mt-4">
          <Button variant="ghost" className="flex-1" onClick={() => setGate(null)}>Noch nicht</Button>
          <Button className="flex-1" onClick={passGate}>Geschafft</Button>
        </div>
      </Modal>
    </div>
  )
}
