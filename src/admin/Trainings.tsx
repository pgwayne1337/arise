import { useCallback, useEffect, useState } from 'react'
import { Button, Card, ErrorText, Modal, SectionTitle } from '../components/ui'
import { errorMessage } from '../lib/errors'
import { useGame } from '../lib/game'
import { supabase } from '../lib/supabase'
import type { Quest } from '../lib/types'
import { youtubeUrl } from '../lib/youtube'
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
  const [approval, setApproval] = useState<Approval>('open')
  const [rank, setRank] = useState('all')
  const [track, setTrack] = useState('all')
  const [kind, setKind] = useState<'all' | Kind>('all')
  const [detail, setDetail] = useState<Quest | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('quests').select('*').eq('is_custom', false).order('est_duration_min').order('title')
    if (error) return setError(errorMessage(error))
    setQuests((data ?? []) as Quest[])
  }, [])
  useEffect(() => void load(), [load])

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

  const row = (q: Quest) => (
    <Card key={q.id} className="mb-2">
      <p className="font-semibold">{q.title}</p>
      <p className="text-xs text-muted">{q.description}</p>
      <p className="text-xs text-muted">{q.est_duration_min} Min. · {INTENSITY[q.intensity_tier ?? ''] ?? 'mittel'} · {q.base_points} Punkte</p>
      {q.needs_check && <p className="text-xs font-semibold mt-1">Inhalt nach Titel unklar, bitte genau ansehen.</p>}
      <div className="flex flex-wrap items-center gap-2 mt-2">
        {q.video_id
          ? <a href={youtubeUrl(q.video_id)} target="_blank" rel="noreferrer" className="text-sm text-primary font-semibold mr-auto py-1.5">Video ansehen</a>
          : <button onClick={() => setDetail(q)} className="text-sm text-primary font-semibold mr-auto py-1.5">Ablauf ansehen</button>}
        {q.approval !== 'rejected' && <Button variant="ghost" className="px-3 py-1.5 text-sm" disabled={busy} onClick={() => decide([q], 'rejected')}>Ablehnen</Button>}
        {q.approval !== 'approved' && <Button className="px-3 py-1.5 text-sm" disabled={busy} onClick={() => decide([q], 'approved')}>Freigeben</Button>}
      </div>
    </Card>
  )

  return (
    <div>
      <p className="text-sm text-muted mb-3">Die Spielerin sieht nur freigegebene Trainings.</p>
      {missing.length > 0 && (
        <Card className="mb-3"><p className="text-sm font-semibold">Noch kein Rang-E-Training freigegeben für: {missing.map((t) => areaName(t.id)).join(', ')}</p></Card>
      )}
      <Chips value={approval} onChange={setApproval} options={APPROVALS.map(([v, l]) => [v, `${l} (${matches.filter((q) => q.approval === v).length})`])} />
      <Chips value={rank} onChange={setRank} options={[['all', 'Alle Ränge'], ...RANKS.filter((r) => quests.some((q) => q.min_tier_code === r)).map((r): [string, string] => [r, `Rang ${r}`])]} />
      <Chips value={track} onChange={setTrack} options={[['all', 'Alle Bereiche'], ...areas.map((a): [string, string] => [a, areaName(a)])]} />
      <Chips<'all' | Kind> value={kind} onChange={setKind} options={[['all', 'Alle Arten'], ...KINDS]} />
      <ErrorText>{error}</ErrorText>
      {shown.length === 0 && <p className="text-muted mt-3">Keine Trainings in dieser Auswahl.</p>}
      {RANKS.flatMap((r) => areas.flatMap((a) => KINDS.map(([k, kindLabel]) => {
        const group = shown.filter((q) => q.min_tier_code === r && q.recommended_track_ids[0] === a && kindOf(q) === k)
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
      <Modal open={Boolean(detail)} onClose={() => setDetail(null)} title={detail?.title ?? ''}>
        <ol className="text-sm max-h-[60vh] overflow-y-auto">
          {detail?.segments_json.map((s, i) => (
            <li key={i} className="flex justify-between gap-3 py-1 border-b border-line"><span>{s.label}</span><span className="text-muted whitespace-nowrap">{s.seconds >= 60 ? `${Math.round((s.seconds / 60) * 10) / 10}`.replace('.', ',') + ' Min.' : `${s.seconds} Sek.`}</span></li>
          ))}
        </ol>
        <Button className="w-full mt-4" onClick={() => setDetail(null)}>Schließen</Button>
      </Modal>
    </div>
  )
}
