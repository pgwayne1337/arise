import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ScaleLink } from '../components/ScaleLink'
import { Button, Card, ErrorText, ProgressBar, SectionTitle, inputClass } from '../components/ui'
import { ageFromBirthDate, bmrMifflin, sevenDayAverage, weightTierTargets } from '../engine/body'
import { useAuth } from '../lib/auth'
import { addDays, todayLocal } from '../lib/date'
import { errorMessage } from '../lib/errors'
import { useGame } from '../lib/game'
import { supabase } from '../lib/supabase'
import type { CalorieFavorite, CalorieLog, HealthMetric } from '../lib/types'
import { useTheme } from '../theme/ThemeProvider'

const DAYS = ['Heute', 'Gestern', 'Vorgestern']

export function Body() {
  const { profile } = useAuth()
  const { config, refresh } = useGame()
  const { t } = useTheme()
  const today = todayLocal()
  const [offset, setOffset] = useState(0) // 0 = heute, 1 = gestern, 2 = vorgestern
  const day = addDays(today, -offset)
  const [confirmed, setConfirmed] = useState<string[]>([])
  const [logs, setLogs] = useState<CalorieLog[]>([])
  const [favs, setFavs] = useState<CalorieFavorite[]>([])
  const [metrics, setMetrics] = useState<HealthMetric[]>([])
  const [label, setLabel] = useState('')
  const [kcal, setKcal] = useState('')
  const [saveFav, setSaveFav] = useState(false)
  const [weight, setWeight] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!profile) return
    const [l, f, m, c] = await Promise.all([
      supabase.from('calorie_logs').select('*').eq('user_id', profile.id).eq('date', day).order('created_at'),
      supabase.from('calorie_favorites').select('*').eq('user_id', profile.id).order('label'),
      supabase.from('health_metrics').select('*').eq('user_id', profile.id).gte('date', addDays(today, -30)).order('date', { ascending: false }),
      supabase.from('calorie_days').select('date').eq('user_id', profile.id).gte('date', addDays(today, -2)),
    ])
    setLogs((l.data ?? []) as CalorieLog[])
    setFavs((f.data ?? []) as CalorieFavorite[])
    setMetrics((m.data ?? []) as HealthMetric[])
    setConfirmed(((c.data ?? []) as { date: string }[]).map((r) => r.date))
  }, [profile, today, day])

  useEffect(() => void load(), [load])

  async function addLog(e: FormEvent) {
    e.preventDefault()
    if (!profile || !label || !kcal) return
    setError('')
    const value = Math.round(Number(kcal))
    const { error } = await supabase.from('calorie_logs').insert({ user_id: profile.id, date: day, label, kcal: value, source: 'manual' })
    if (error) return setError(errorMessage(error))
    if (saveFav && !favs.some((f) => f.label === label)) await supabase.from('calorie_favorites').insert({ user_id: profile.id, label, kcal: value })
    setLabel('')
    setKcal('')
    setSaveFav(false)
    void load()
  }

  async function addFav(f: CalorieFavorite) {
    if (!profile) return
    await supabase.from('calorie_logs').insert({ user_id: profile.id, date: day, label: f.label, kcal: f.kcal, source: 'favorite' })
    void load()
  }

  async function removeLog(id: string) {
    await supabase.from('calorie_logs').delete().eq('id', id)
    void load()
  }

  async function confirmDay(value: boolean) {
    setError('')
    const { error } = await supabase.rpc('confirm_calorie_day', { p_date: day, p_confirmed: value })
    if (error) return setError(errorMessage(error))
    await load()
    void refresh() // Fortschritt der Aufträge
  }

  async function saveWeight(e: FormEvent) {
    e.preventDefault()
    if (!profile || !weight) return
    const { error } = await supabase.from('health_metrics').upsert(
      { user_id: profile.id, date: today, weight_kg: Number(weight.replace(',', '.')), source: 'manual', updated_at: new Date().toISOString() },
      { onConflict: 'user_id,date' },
    )
    if (error) return setError(errorMessage(error))
    setWeight('')
    void load()
  }

  const isConfirmed = confirmed.includes(day)
  const eaten = logs.reduce((s, l) => s + l.kcal, 0)
  const weightEntries = metrics.filter((m) => m.weight_kg != null).map((m) => ({ date: m.date, weight_kg: Number(m.weight_kg), source: m.source }))
  const avg = sevenDayAverage(weightEntries, today)
  const currentWeight = avg ?? weightEntries[0]?.weight_kg ?? (profile?.start_weight_kg ? Number(profile.start_weight_kg) : null)
  const bmr =
    profile?.height_cm && profile.birth_date && profile.sex && currentWeight
      ? bmrMifflin(currentWeight, Number(profile.height_cm), ageFromBirthDate(profile.birth_date, today), profile.sex)
      : null
  const restingBurn = bmr ? Math.round(bmr * Number(config?.bmr_activity_factor ?? 1.15)) : null
  const target = profile?.daily_kcal_target ?? null
  const start = profile?.start_weight_kg ? Number(profile.start_weight_kg) : null
  const goal = profile?.target_weight_kg ? Number(profile.target_weight_kg) : null
  const tiers = start && goal ? weightTierTargets(start, goal) : null
  const goalProgress = start && goal && avg && start !== goal ? (start - avg) / (start - goal) : 0

  return (
    <div>
      <h1 className="font-display text-2xl font-black mb-3">{t('tab_body')}</h1>

      <div className="flex gap-2 mb-3">
        {DAYS.map((label, i) => (
          <button key={label} onClick={() => { setOffset(i); setError('') }}
            className={`flex-1 px-2 py-1.5 rounded-full text-sm border ${offset === i ? 'bg-primary text-on-primary border-primary' : 'border-line bg-surface'}`}>
            {label}{confirmed.includes(addDays(today, -i)) ? ' ✓' : ''}
          </button>
        ))}
      </div>

      <Card>
        <div className="flex justify-between items-end">
          <div>
            <p className="text-xs text-muted">{DAYS[offset]} gegessen</p>
            <p className="font-display text-3xl font-black tabular">{eaten} kcal</p>
          </div>
          {target && <p className="text-sm text-muted tabular">Ziel {target} kcal</p>}
        </div>
        {target && <div className="mt-2"><ProgressBar value={eaten / target} color={eaten > target ? '#DC2626' : undefined} /></div>}
        {restingBurn && <p className="text-xs text-muted mt-2">Grundumsatz inkl. Alltag ca. {restingBurn} kcal (Schritte und Training kommen mit der Uhr-Anbindung dazu).</p>}
      </Card>

      {!isConfirmed && (
        <>
          <SectionTitle>Eintragen</SectionTitle>
          <form onSubmit={addLog} className="flex gap-2">
            <input className={inputClass} placeholder="Was?" value={label} onChange={(e) => setLabel(e.target.value)} />
            <input className={`${inputClass} w-24`} placeholder="kcal" inputMode="numeric" value={kcal} onChange={(e) => setKcal(e.target.value.replace(/\D/g, ''))} />
            <Button type="submit">+</Button>
          </form>
          <label className="flex items-center gap-2 text-sm text-muted mt-2">
            <input type="checkbox" checked={saveFav} onChange={(e) => setSaveFav(e.target.checked)} /> Als Favorit speichern
          </label>
          {favs.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {favs.map((f) => (
                <button key={f.id} onClick={() => addFav(f)} className="px-3 py-1.5 rounded-full text-sm border border-line">{f.label} · {f.kcal}</button>
              ))}
            </div>
          )}
        </>
      )}
      <div className="mt-3">
        {logs.map((l) => (
          <div key={l.id} className="flex justify-between items-center py-1.5 border-b border-line">
            <span>{l.label}</span>
            <span className="flex items-center gap-3 tabular">{l.kcal} kcal
              {!isConfirmed && <button onClick={() => removeLog(l.id)} className="text-muted" aria-label="Löschen">✕</button>}
            </span>
          </div>
        ))}
      </div>

      {isConfirmed ? (
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-sm font-semibold">✓ Vollständig eingetragen</p>
          <button className="text-sm text-muted underline" onClick={() => confirmDay(false)}>Wieder öffnen</button>
        </div>
      ) : logs.length > 0 ? (
        <Button className="w-full mt-3" onClick={() => confirmDay(true)}>{DAYS[offset]} ist vollständig eingetragen</Button>
      ) : (
        <p className="text-xs text-muted mt-3">Mit mindestens einem Eintrag kannst du den Tag als vollständig bestätigen.</p>
      )}
      <ErrorText>{error}</ErrorText>

      <SectionTitle>Gewicht</SectionTitle>
      <Card>
        <div className="flex justify-between">
          <div>
            <p className="text-xs text-muted">7-Tage-Schnitt</p>
            <p className="font-display text-2xl font-black tabular">{avg != null ? `${avg.toFixed(1)} kg` : '–'}</p>
          </div>
          {goal && <p className="text-sm text-muted text-right">Ziel {goal.toFixed(1)} kg<br />Start {start?.toFixed(1)} kg</p>}
        </div>
        {goal && start && <div className="mt-2"><ProgressBar value={goalProgress} /></div>}
        {tiers && (
          <div className="grid grid-cols-6 gap-1 mt-3 text-center text-xs">
            {Object.entries(tiers).map(([code, kg]) => (
              <div key={code} className={`rounded py-1 ${avg != null && avg <= kg ? 'bg-primary text-on-primary' : 'bg-line'}`}>
                <div className="font-bold">{code}</div><div className="tabular">{kg.toFixed(1)}</div>
              </div>
            ))}
          </div>
        )}
        <form onSubmit={saveWeight} className="flex gap-2 mt-3">
          <input className={inputClass} placeholder="Heutiges Gewicht (kg)" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} />
          <Button type="submit">Speichern</Button>
        </form>
        {profile && <ScaleLink userId={profile.id} onSynced={load} />}
        <div className="mt-3 text-sm">
          {weightEntries.slice(0, 7).map((m) => (
            <div key={m.date} className="flex justify-between text-muted"><span>{m.date}{m.source === 'scale' && ' · Waage'}</span><span className="tabular">{m.weight_kg.toFixed(1)} kg</span></div>
          ))}
        </div>
      </Card>
    </div>
  )
}
