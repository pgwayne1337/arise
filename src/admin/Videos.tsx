import { useCallback, useEffect, useState } from 'react'
import { Button, Card, ErrorText, SectionTitle } from '../components/ui'
import { errorMessage } from '../lib/errors'
import { supabase } from '../lib/supabase'
import type { Quest } from '../lib/types'
import { youtubeUrl } from '../lib/youtube'
import { useTheme } from '../theme/ThemeProvider'

/** Videotrainings ansehen, ein- und ausschalten */
export function VideoAdmin() {
  const { trackSubtitle, trackName } = useTheme()
  const [quests, setQuests] = useState<Quest[]>([])
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('quests').select('*').not('video_id', 'is', null).eq('is_custom', false).order('est_duration_min')
    if (error) return setError(errorMessage(error))
    setQuests((data ?? []) as Quest[])
  }, [])
  useEffect(() => void load(), [load])

  async function toggle(q: Quest) {
    setError('')
    const { error } = await supabase.from('quests').update({ active: !q.active }).eq('id', q.id)
    if (error) return setError(errorMessage(error))
    void load()
  }

  const row = (q: Quest) => (
    <Card key={q.id} className="mb-2 flex items-center gap-3">
      <div className="flex-1 min-w-0">
        <p className="font-semibold">{q.title}</p>
        <p className="text-xs text-muted">{q.description}</p>
        <p className="text-xs text-muted">{q.est_duration_min} Min. · Rang {q.min_tier_code} · {q.base_points} P</p>
        <a href={youtubeUrl(q.video_id ?? '')} target="_blank" rel="noreferrer" className="text-sm text-primary font-semibold">Ansehen</a>
      </div>
      <Button variant={q.active ? 'ghost' : 'primary'} className="px-3 py-1.5 text-sm" onClick={() => toggle(q)}>{q.active ? 'Ausschalten' : 'Einschalten'}</Button>
    </Card>
  )

  const off = quests.filter((q) => !q.active)
  const tracks = [...new Set(quests.map((q) => q.recommended_track_ids[0]))]
  return (
    <div>
      <p className="text-sm text-muted">Ausgeschaltete Videos sieht die Spielerin nicht.</p>
      <ErrorText>{error}</ErrorText>
      {off.length > 0 && <SectionTitle>Ausgeschaltet ({off.length})</SectionTitle>}
      {off.map(row)}
      {tracks.map((id) => {
        const on = quests.filter((q) => q.active && q.recommended_track_ids[0] === id)
        return on.length > 0 && <div key={id}><SectionTitle>{trackSubtitle(id) || trackName(id)}</SectionTitle>{on.map(row)}</div>
      })}
    </div>
  )
}
