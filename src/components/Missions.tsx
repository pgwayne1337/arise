import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { errorMessage } from '../lib/errors'
import { useGame } from '../lib/game'
import { supabase } from '../lib/supabase'
import type { ActiveMission, Mission } from '../lib/types'
import { useTheme } from '../theme/ThemeProvider'
import { RewardModal, type Reward } from './RewardModal'
import { Button, Card, ErrorText, Modal, ProgressBar, SectionTitle } from './ui'

const UNIT: Record<Mission['kind'], string> = {
  kcal_streak: 'Tagen in Folge', kcal_days: 'Tagen', training_count: 'Trainings', training_minutes: 'Minuten',
}
const CATEGORY = { kcal: 'Kalorien', training: 'Training' } as const

const titleOf = (m: Mission, kcal: number | null) => m.title.replace('{kcal}', String(kcal ?? '?'))

/** Laufende Aufträge. Mit showOffers zusätzlich die Liste zum Annehmen. */
export function Missions({ showOffers = false }: { showOffers?: boolean }) {
  const { profile } = useAuth()
  const { refresh, config, progress } = useGame()
  const { t } = useTheme()
  const [missions, setMissions] = useState<Mission[]>([])
  const [active, setActive] = useState<ActiveMission[]>([])
  const [ready, setReady] = useState(false)
  const [reward, setReward] = useState<Reward | null>(null)
  const [abandon, setAbandon] = useState<ActiveMission | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const [all, mine] = await Promise.all([
      supabase.from('missions').select('*').eq('active', true).order('sort_order'),
      supabase.rpc('my_missions'),
    ])
    setMissions((all.data ?? []) as Mission[])
    setActive((mine.data ?? []) as ActiveMission[])
    setReady(true)
  }, [])

  // Nach jedem Neuladen des Spielstands (z. B. Training geschafft) Fortschritt aktualisieren
  useEffect(() => void load(), [load, progress])

  async function call(fn: string, args: Record<string, string>) {
    setBusy(true)
    setError('')
    const { data, error } = await supabase.rpc(fn, args)
    setBusy(false)
    if (error) {
      setError(errorMessage(error))
      return null
    }
    await load()
    return (data ?? true) as unknown
  }

  async function claim(a: ActiveMission) {
    const r = await call('claim_mission', { p_id: a.id })
    if (!r) return
    setReward(r as Reward)
    void refresh()
  }

  const byId = Object.fromEntries(missions.map((m) => [m.id, m]))
  const running = active.filter((a) => byId[a.mission_id])
  const minKcal = config?.kcal_target_min ?? 1200
  const target = profile?.daily_kcal_target ?? null
  if (!ready || (!showOffers && running.length === 0 && !reward)) return null

  return (
    <>
      <SectionTitle>{t('missions')}</SectionTitle>
      {running.map((a) => {
        const m = byId[a.mission_id]
        return (
          <Card key={a.id} className="mb-2">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold">{titleOf(m, a.kcal_limit)}</p>
                <p className="text-xs text-muted mt-0.5">
                  {a.done ? 'Geschafft' : a.days_left === 0 ? 'Zeitraum vorbei, Nachtragen noch möglich' : a.days_left === 1 ? 'Letzter Tag' : `Noch ${a.days_left} Tage`}
                </p>
              </div>
              <span className="font-display font-bold text-primary tabular">+{m.base_points}</span>
            </div>
            <div className="mt-2"><ProgressBar value={a.progress / m.target} /></div>
            <div className="flex items-center justify-between mt-1.5">
              <p className="text-xs text-muted tabular">{a.progress} von {m.target} {UNIT[m.kind]}</p>
              {!a.done && <button className="text-xs text-muted underline" onClick={() => setAbandon(a)}>Aufgeben</button>}
            </div>
            {m.category === 'kcal' && !a.done && <p className="text-xs text-muted mt-1">Ein Tag zählt, wenn du ihn im Tab <Link to="/body" className="underline">{t('tab_body')}</Link> als vollständig bestätigst. Das geht bis zu 2 Tage nachträglich.</p>}
            {a.done && <Button className="w-full mt-2" disabled={busy} onClick={() => claim(a)}>Belohnung abholen</Button>}
          </Card>
        )
      })}

      {showOffers && (['kcal', 'training'] as const).filter((c) => !running.some((a) => byId[a.mission_id].category === c)).map((c) => (
        <div key={c} className="mb-3">
          <p className="text-xs uppercase tracking-wide text-muted mb-1">{CATEGORY[c]}: einen auswählen</p>
          {c === 'kcal' && (target == null || target <= minKcal) ? (
            <Card><p className="text-sm text-muted">Sobald ein Kalorienziel über {minKcal} kcal eingetragen ist, gibt es hier Aufträge.</p></Card>
          ) : (
            missions.filter((m) => m.category === c).map((m) => (
              <Card key={m.id} className="mb-2 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold">{titleOf(m, target)}</p>
                  <p className="text-xs text-muted">{m.description}</p>
                  <p className="text-xs mt-0.5 tabular">
                    +{m.base_points} {t('currency_short')} · {m.total_xp} XP · {m.window_days} Tage Zeit
                  </p>
                </div>
                <Button className="px-3 py-1.5 text-sm" disabled={busy} onClick={() => call('accept_mission', { p_mission_id: m.id })}>Annehmen</Button>
              </Card>
            ))
          )}
        </div>
      ))}
      <ErrorText>{error}</ErrorText>

      <Modal open={Boolean(abandon)} title="Auftrag aufgeben?" onClose={() => setAbandon(null)}>
        <p>Es kostet nichts. Der Fortschritt ist aber weg.</p>
        <div className="flex gap-2 mt-4">
          <Button variant="ghost" className="flex-1" onClick={() => setAbandon(null)}>Weitermachen</Button>
          <Button variant="danger" className="flex-1" onClick={() => { const a = abandon; setAbandon(null); if (a) void call('abandon_mission', { p_id: a.id }) }}>Aufgeben</Button>
        </div>
      </Modal>
      <RewardModal reward={reward} onClose={() => setReward(null)} fighterLabel="Main-Pokémon" />
    </>
  )
}
