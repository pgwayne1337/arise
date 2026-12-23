import { useEffect, useState } from 'react'
import { useAuth } from '../lib/auth'
import { useGame } from '../lib/game'
import { Missions } from '../components/Missions'
import { SectionTitle } from '../components/ui'
import { isQuestUnlocked, isTrackUnlocked, lockedCombo, questMatchesTrack } from '../lib/selectors'
import { supabase } from '../lib/supabase'
import type { Quest } from '../lib/types'
import { useTheme } from '../theme/ThemeProvider'
import { QuestRow } from './Home'

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button onClick={onClick} className={`px-3 py-1.5 rounded-full text-sm whitespace-nowrap border ${active ? 'bg-primary text-on-primary border-primary' : 'border-line text-fg'}`}>
      {children}
    </button>
  )
}

export function Quests() {
  const { profile } = useAuth()
  const { tracks, progress } = useGame()
  const { t, trackName } = useTheme()
  const [quests, setQuests] = useState<Quest[]>([])
  const [filter, setFilter] = useState<string>(profile?.primary_track_id ? 'focus' : 'all')
  const [view, setView] = useState<'quests' | 'missions'>('quests')
  const [onlyVideo, setOnlyVideo] = useState(false)
  const [duration, setDuration] = useState<number | null>(null)

  useEffect(() => {
    supabase.from('quests').select('*').eq('active', true).order('est_duration_min').then(({ data }) => setQuests((data ?? []) as Quest[]))
  }, [])

  const unlocked = tracks.filter((tr) => isTrackUnlocked(tr, progress))
  const trackId = filter === 'focus' ? profile?.primary_track_id : filter === 'all' ? null : filter
  const track = tracks.find((tr) => tr.id === trackId)
  const list = quests.filter((q) => (!track || questMatchesTrack(q, track)) && (!onlyVideo || q.video_id) && (!duration || q.est_duration_min === duration))
  const durations = [...new Set(quests.map((q) => q.est_duration_min))].sort((a, b) => a - b)
  const open = list.filter((q) => isQuestUnlocked(q, tracks, progress))
  const combos = list.filter((q) => lockedCombo(q, tracks, progress))
  const locked = list.filter((q) => !isQuestUnlocked(q, tracks, progress) && !combos.includes(q))

  return (
    <div>
      <h1 className="font-display text-2xl font-black mb-3">{t('quests')}</h1>
      <div className="flex gap-2 pb-3">
        <Chip active={view === 'quests'} onClick={() => setView('quests')}>Sofort trainieren</Chip>
        <Chip active={view === 'missions'} onClick={() => setView('missions')}>{t('missions')}</Chip>
      </div>
      {view === 'missions' ? <Missions showOffers /> : <>
      <div className="flex gap-2 overflow-x-auto pb-2 -mx-4 px-4">
        {profile?.primary_track_id && <Chip active={filter === 'focus'} onClick={() => setFilter('focus')}>Mein Fokus</Chip>}
        <Chip active={filter === 'all'} onClick={() => setFilter('all')}>Alle</Chip>
        {unlocked.map((tr) => (
          <Chip key={tr.id} active={filter === tr.id} onClick={() => setFilter(tr.id)}>{trackName(tr.id)}</Chip>
        ))}
      </div>
      <div className="flex gap-2 overflow-x-auto pb-3 -mx-4 px-4">
        <Chip active={duration === null} onClick={() => setDuration(null)}>Jede Dauer</Chip>
        <Chip active={onlyVideo} onClick={() => setOnlyVideo(!onlyVideo)}>Nur Videos</Chip>
        {durations.map((d) => <Chip key={d} active={duration === d} onClick={() => setDuration(d)}>{`${d} Min.`}</Chip>)}
      </div>
      {open.map((q) => <QuestRow key={q.id} quest={q} />)}
      {locked.length > 0 && (
        <>
          <SectionTitle>Mit höherem Rang</SectionTitle>
          {locked.map((q) => <QuestRow key={q.id} quest={q} locked />)}
        </>
      )}
      {combos.length > 0 && (
        <>
          <SectionTitle>Zum Freischalten</SectionTitle>
          {combos.map((q) => <QuestRow key={q.id} quest={q} locked />)}
        </>
      )}
      {list.length === 0 && <p className="text-muted">Keine passenden {t('quests')}.</p>}
      </>}
    </div>
  )
}
