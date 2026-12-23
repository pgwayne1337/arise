import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button, Card, ErrorText, SectionTitle } from '../components/ui'
import { errorMessage } from '../lib/errors'
import { useGame } from '../lib/game'
import { supabase } from '../lib/supabase'
import type { Exercise, Quest } from '../lib/types'
import { useTheme } from '../theme/ThemeProvider'

type Approval = Quest['approval']
type Kind = 'guided' | 'video'
const RANKS = ['E', 'D', 'C', 'B', 'A', 'S'] as const
const APPROVALS: [Approval, string][] = [['open', 'Offen'], ['approved', 'Freigegeben'], ['rejected', 'Abgelehnt']]
const KINDS: [Kind, string][] = [['guided', 'Geführt mit Timer'], ['video', 'Videotraining']]
const INTENSITY: Record<string, string> = { low: 'leicht', moderate: 'mittel', high: 'intensiv' }
const kindOf = (q: Quest): Kind => (q.video_id ? 'video' : 'guided')

function Chips<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-2 -mx-4 px-4">
      {options.map(([v, label]) => (
        <button key={v} onClick={() => onChange(v)} aria-pressed={value === v}
          className={`px-3 py-1.5 rounded-full text-sm whitespace-nowrap border ${value === v ? 'bg-primary text-on-primary border-primary' : 'border-line'}`}>{label}</button>
      ))}
    </div>
  )
}

/** Alle Trainings nach Rang, Bereich und Art. Die Spielerin sieht nur freigegebene. */
export function TrainingAdmin() {
  const { trackSubtitle, trackName } = useTheme()
  const { tracks } = useGame()
  const [quests, setQuests] = useState<Quest[] | null>(null)
  const [exercises, setExercises] = useState<Record<string, Exercise>>({})
  // Filter stehen in der Adresse und überleben so die Vorschau
  const [params, setParams] = useSearchParams()
  const nav = useNavigate()
  const approval = (params.get('approval') ?? 'open') as Approval
  const rank = params.get('rank') ?? 'all'
  const track = params.get('track') ?? 'all'
  const kind = (params.get('kind') ?? 'all') as 'all' | Kind
  const at = params.get('at')
  const setParam = (key: string) => (value: string) => setParams((p) => { p.set(key, value); p.delete('at'); return p }, { replace: true })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const [{ data, error }, ex] = await Promise.all([
      supabase.from('quests').select('*, quest_feedback(rating, from_rank, created_at)').eq('is_custom', false).order('est_duration_min').order('title'),
      supabase.from('exercises').select('*'),
    ])
    if (error || ex.error) return setError(errorMessage(error ?? ex.error))
    setExercises(Object.fromEntries(((ex.data ?? []) as Exercise[]).map((e) => [e.id, e])))
    setQuests((data ?? []) as Quest[])
  }, [])
  useEffect(() => void load(), [load])

  // Nach der Vorschau wieder beim selben Training stehen
  const loaded = quests !== null
  useEffect(() => {
    if (loaded && at) document.getElementById(`training-${at}`)?.scrollIntoView({ block: 'center' })
  }, [loaded, at])

  function preview(q: Quest) {
    setParams((p) => { p.set('at', q.id); return p }, { replace: true })
    nav(`/quest/${q.id}`)
  }

  async function decide(list: Quest[], to: Approval) {
    setError('')
    setBusy(true)
    const { error } = await supabase.from('quests').update({ approval: to }).in('id', list.map((q) => q.id))
    if (error) setError(errorMessage(error))
    await load()
    setBusy(false)
  }

  if (!quests) return error ? <ErrorText>{error}</ErrorText> : <p className="text-muted">Lädt …</p>

  const areaName = (id: string) => trackSubtitle(id) || trackName(id)
  const areas = [...new Set(quests.map((q) => q.recommended_track_ids[0]))]
    .sort((a, b) => tracks.findIndex((t) => t.id === a) - tracks.findIndex((t) => t.id === b))
  const matches = quests.filter((q) => (rank === 'all' || q.min_tier_code === rank) && (track === 'all' || q.recommended_track_ids[0] === track) && (kind === 'all' || kindOf(q) === kind))
  const shown = matches.filter((q) => q.approval === approval)
  // Ohne freigegebenes Rang-E-Training kann die Spielerin in einem Startbereich nichts trainieren
  const missing = tracks.filter((t) => t.category === 'base' && !quests.some((q) => q.approval === 'approved' && q.min_tier_code === 'E' && q.recommended_track_ids[0] === t.id))

  /** Was der Spielerin in einem geführten Training fehlt: Abschnitte ohne Anleitung, Übungen ohne Bild und Video */
  const gaps = (q: Quest): string[] => {
    if (q.video_id) return []
    const segs = q.segments_json.filter((s) => s.kind !== 'rest')
    const noGuide = [...new Set(segs.filter((s) => !s.exercises?.some((id) => exercises[id])).map((s) => s.label))]
    const used = [...new Set(segs.flatMap((s) => s.exercises ?? []))].map((id) => exercises[id]).filter(Boolean)
    const noImage = used.filter((e) => !e.image_optional && !e.custom_image_url && e.image_urls.length === 0).map((e) => (e.video_url ? `${e.name} (Video vorhanden)` : e.name))
    return [...(noGuide.length ? [`Ohne Anleitung: ${noGuide.join('; ')}`] : []), ...(noImage.length ? [`Ohne Bild: ${noImage.join('; ')}`] : [])]
  }

  const lastFeedback = (q: Quest) => [...(q.quest_feedback ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
  const feedbackText = (q: Quest) => {
    const f = lastFeedback(q)
    if (!f) return null
    const date = new Date(f.created_at).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })
    return f.rating === 'too_hard' ? `Spielerin am ${date}: zu schwer (war Rang ${f.from_rank}, jetzt Rang ${q.min_tier_code})` : `Spielerin am ${date}: gefällt ihr nicht`
  }
  // Rückmeldungen stehen oben, sonst gehen sie zwischen den offenen Trainings unter
  const flagged = approval === 'approved' ? [] : shown.filter(lastFeedback)

  const row = (q: Quest) => (
    <div key={q.id} id={`training-${q.id}`}>
    <Card className="mb-2">
      <p className="font-semibold">{q.title}</p>
      <p className="text-xs text-muted">{q.description}</p>
      <p className="text-xs text-muted">{q.est_duration_min} Min. · {INTENSITY[q.intensity_tier ?? ''] ?? 'mittel'} · {q.base_points} Punkte</p>
      {feedbackText(q) && <p className="text-xs font-semibold text-primary mt-1">{feedbackText(q)}</p>}
      {q.needs_check && q.approval === 'open' && <p className="text-xs font-semibold mt-1">Inhalt nach Titel unklar, bitte genau ansehen.</p>}
      {gaps(q).map((g) => <p key={g} className="text-xs mt-1">{g}</p>)}
      <div className="flex flex-wrap items-center gap-2 mt-2">
        <button onClick={() => preview(q)} className="text-sm text-primary font-semibold mr-auto py-1.5">Vorschau</button>
        {q.approval !== 'rejected' && <Button variant="ghost" className="px-3 py-1.5 text-sm" disabled={busy} onClick={() => decide([q], 'rejected')}>Ablehnen</Button>}
        {q.approval !== 'approved' && <Button className="px-3 py-1.5 text-sm" disabled={busy} onClick={() => decide([q], 'approved')}>Freigeben</Button>}
      </div>
    </Card>
    </div>
  )

  return (
    <div>
      <p className="text-sm text-muted mb-3">Die Spielerin sieht nur freigegebene Trainings. Die Vorschau zeigt den Trainingsbildschirm wie bei ihr.</p>
      {missing.length > 0 && (
        <Card className="mb-3"><p className="text-sm font-semibold">Noch kein Rang-E-Training freigegeben für: {missing.map((t) => areaName(t.id)).join(', ')}</p></Card>
      )}
      <Chips value={approval} onChange={setParam('approval')} options={APPROVALS.map(([v, l]) => [v, `${l} (${matches.filter((q) => q.approval === v).length})`])} />
      <Chips value={rank} onChange={setParam('rank')} options={[['all', 'Alle Ränge'], ...RANKS.filter((r) => quests.some((q) => q.min_tier_code === r)).map((r): [string, string] => [r, `Rang ${r}`])]} />
      <Chips value={track} onChange={setParam('track')} options={[['all', 'Alle Bereiche'], ...areas.map((a): [string, string] => [a, areaName(a)])]} />
      <Chips<'all' | Kind> value={kind} onChange={setParam('kind')} options={[['all', 'Alle Arten'], ...KINDS]} />
      <ErrorText>{error}</ErrorText>
      {shown.length === 0 && <p className="text-muted mt-3">Keine Trainings in dieser Auswahl.</p>}
      {flagged.length > 0 && <section><SectionTitle>Rückmeldungen ({flagged.length})</SectionTitle>{flagged.map(row)}</section>}
      {RANKS.flatMap((r) => areas.flatMap((a) => KINDS.map(([k, kindLabel]) => {
        const group = shown.filter((q) => !flagged.includes(q) && q.min_tier_code === r && q.recommended_track_ids[0] === a && kindOf(q) === k)
        if (group.length === 0) return null
        return (
          <section key={`${r}-${a}-${k}`}>
            <SectionTitle>Rang {r} · {areaName(a)} · {kindLabel}</SectionTitle>
            {approval !== 'approved' && group.length > 1 && (
              <Button variant="ghost" className="w-full py-1.5 text-sm mb-2" disabled={busy} onClick={() => decide(group, 'approved')}>Alle {group.length} freigeben</Button>
            )}
            {group.map(row)}
          </section>
        )
      })))}
    </div>
  )
}
