import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ExerciseGuide } from '../components/ExerciseGuide'
import { RewardModal, type Reward } from '../components/RewardModal'
import { Button, Card, ErrorText, Modal } from '../components/ui'
import { formatDuration } from '../lib/date'
import { errorMessage } from '../lib/errors'
import { useGame } from '../lib/game'
import { supabase } from '../lib/supabase'
import type { Exercise, Quest, Segment } from '../lib/types'
import { useTheme } from '../theme/ThemeProvider'

const KIND_LABEL = { warmup: 'Aufwärmen', work: 'Belastung', rest: 'Pause', cooldown: 'Cool-down' }

// Kurze Signaltöne über WebAudio (kein Asset nötig)
let audioCtx: AudioContext | null = null
function beep(freq: number, ms: number) {
  try {
    audioCtx ??= new AudioContext()
    const osc = audioCtx.createOscillator()
    const gain = audioCtx.createGain()
    osc.frequency.value = freq
    gain.gain.value = 0.15
    osc.connect(gain).connect(audioCtx.destination)
    osc.start()
    osc.stop(audioCtx.currentTime + ms / 1000)
  } catch {
    /* Ton ist optional */
  }
}

export function QuestPlayer() {
  const { id } = useParams()
  const nav = useNavigate()
  const game = useGame()
  const { t, trackName } = useTheme()
  const [quest, setQuest] = useState<Quest | null>(null)
  const [index, setIndex] = useState(-1) // -1 = Übersicht
  const [remaining, setRemaining] = useState(0)
  const [paused, setPaused] = useState(false)
  const [done, setDone] = useState(false)
  const [reward, setReward] = useState<Reward | null>(null)
  const [error, setError] = useState('')
  const [confirmExit, setConfirmExit] = useState(false)
  const [exercises, setExercises] = useState<Record<string, Exercise>>({})
  const [guide, setGuide] = useState<Exercise[] | null>(null)
  const endAt = useRef(0)
  const startedAt = useRef(0)
  const lastBeep = useRef(-1)
  const wakeLock = useRef<WakeLockSentinel | null>(null)

  useEffect(() => {
    supabase.from('quests').select('*').eq('id', id).single().then(async ({ data }) => {
      const q = data as Quest
      setQuest(q)
      const ids = [...new Set((q?.segments_json ?? []).flatMap((sg) => sg.exercises ?? []))]
      if (ids.length) {
        const { data: ex } = await supabase.from('exercises').select('*').in('id', ids)
        setExercises(Object.fromEntries(((ex ?? []) as Exercise[]).map((e) => [e.id, e])))
      }
    })
  }, [id])

  const guideFor = (sg: Segment | undefined) => (sg?.exercises ?? []).map((x) => exercises[x]).filter(Boolean)

  const segments = useMemo(() => quest?.segments_json ?? [], [quest])
  const seg = index >= 0 ? segments[index] : undefined
  const totalSec = segments.reduce((s, x) => s + x.seconds, 0)

  const goTo = useCallback(
    (i: number) => {
      if (i >= segments.length) {
        setDone(true)
        setIndex(segments.length)
        beep(1046, 400)
        return
      }
      setIndex(i)
      setRemaining(segments[i].seconds)
      endAt.current = Date.now() + segments[i].seconds * 1000
      lastBeep.current = -1
      beep(segments[i].kind === 'work' ? 880 : 523, 250)
    },
    [segments],
  )

  function start() {
    startedAt.current = Date.now()
    navigator.wakeLock?.request('screen').then((l) => (wakeLock.current = l)).catch(() => {})
    goTo(0)
  }

  useEffect(() => () => void wakeLock.current?.release().catch(() => {}), [])

  // Zeitbasis über Date.now(), damit der Timer auch nach Hintergrund stimmt
  useEffect(() => {
    if (index < 0 || done || paused) return
    const h = setInterval(() => {
      const left = Math.ceil((endAt.current - Date.now()) / 1000)
      setRemaining(Math.max(0, left))
      if (left <= 3 && left > 0 && lastBeep.current !== left) {
        lastBeep.current = left
        beep(660, 120)
      }
      if (left <= 0) goTo(index + 1)
    }, 200)
    return () => clearInterval(h)
  }, [index, done, paused, goTo])

  function togglePause() {
    if (paused) endAt.current = Date.now() + remaining * 1000
    setPaused(!paused)
  }

  async function finish() {
    if (!quest) return
    setError('')
    const duration = Math.round((Date.now() - startedAt.current) / 1000)
    const { data, error } = await supabase.rpc('complete_quest', { p_quest_id: quest.id, p_duration_sec: duration })
    if (error) return setError(errorMessage(error))
    setReward(data as Reward)
    void game.refresh()
  }

  if (!quest) return <div className="p-6 text-muted">Lade …</div>

  if (index < 0) {
    return (
      <div className="p-4 max-w-lg mx-auto">
        <button onClick={() => nav(-1)} className="text-muted mb-3">← Zurück</button>
        <h1 className="font-display text-2xl font-black">{quest.title}</h1>
        <p className="text-muted mt-1">{quest.description}</p>
        <p className="mt-3 text-sm">{quest.est_duration_min} Min. · +{quest.base_points} {t('currency_short')} · {quest.total_xp} XP</p>
        <div className="flex flex-wrap gap-2 mt-2">
          {Object.entries(quest.track_xp_splits_json).filter(([, v]) => v > 0).map(([k, v]) => (
            <span key={k} className="text-xs px-2 py-1 rounded-full bg-line">{trackName(k)} {v} %</span>
          ))}
        </div>
        <Card className="mt-4 max-h-[45vh] overflow-y-auto">
          {segments.map((s, i) => (
            <div key={i} className="flex justify-between py-1 text-sm border-b border-line last:border-0">
              {guideFor(s).length > 0 ? (
                <button className="text-left underline decoration-dotted" onClick={() => setGuide(guideFor(s))}>{s.label}</button>
              ) : (
                <span className={s.kind === 'rest' ? 'text-muted' : ''}>{s.label}</span>
              )}
              <span className="tabular text-muted">{formatDuration(s.seconds)}</span>
            </div>
          ))}
        </Card>
        <p className="text-xs text-muted mt-2">Unterstrichene Übungen antippen für die Anleitung.</p>
        <Button className="w-full mt-4 py-4 text-lg" onClick={start}>{t('quest_start')}</Button>
        {guide && <ExerciseGuide exercises={guide} onClose={() => setGuide(null)} />}
      </div>
    )
  }

  const next = segments[index + 1]
  const elapsed = segments.slice(0, Math.max(0, index)).reduce((s, x) => s + x.seconds, 0) + (seg ? seg.seconds - remaining : 0)

  return (
    <div className="min-h-screen flex flex-col p-4 max-w-lg mx-auto">
      <div className="flex justify-between items-center">
        <button onClick={() => (done ? nav('/') : setConfirmExit(true))} className="text-muted">✕ Beenden</button>
        <span className="text-sm text-muted tabular">{formatDuration(elapsed)} / {formatDuration(totalSec)}</span>
      </div>
      <div className="h-1.5 bg-line rounded-full mt-2 overflow-hidden">
        <div className="h-full bg-primary transition-all" style={{ width: `${(elapsed / totalSec) * 100}%` }} />
      </div>

      {done ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center">
          <p className="font-display text-3xl font-black">{quest.title}</p>
          <p className="text-muted mt-2">abgeschlossen</p>
          <Button className="mt-6 px-8 py-4 text-lg" onClick={finish} disabled={Boolean(reward)}>Belohnung abholen</Button>
          <ErrorText>{error}</ErrorText>
        </div>
      ) : (
        seg && (
          <div className="flex-1 flex flex-col items-center justify-center text-center">
            <p className={`uppercase tracking-widest text-sm font-bold ${seg.kind === 'work' ? 'text-primary' : 'text-muted'}`}>{KIND_LABEL[seg.kind]}</p>
            <p className="font-display text-3xl font-black mt-2 px-2">{seg.label}</p>
            {guideFor(seg).length > 0 && (
              <button className="mt-3 text-primary font-semibold underline" onClick={() => setGuide(guideFor(seg))}>Anleitung</button>
            )}
            <p className="font-mono text-8xl font-bold mt-6 tabular">{formatDuration(remaining)}</p>
            {next && (
              <p className="text-muted mt-6">
                Danach: {guideFor(next).length > 0 ? <button className="underline decoration-dotted" onClick={() => setGuide(guideFor(next))}>{next.label}</button> : next.label}
              </p>
            )}
            <div className="flex gap-3 mt-8">
              <Button variant="ghost" onClick={() => goTo(Math.max(0, index - 1))}>Zurück</Button>
              <Button onClick={togglePause} className="px-8">{paused ? 'Weiter' : 'Pause'}</Button>
              <Button variant="ghost" onClick={() => goTo(index + 1)}>Überspringen</Button>
            </div>
          </div>
        )
      )}

      <Modal open={confirmExit} title="Training abbrechen?" onClose={() => setConfirmExit(false)}>
        <p>Abgebrochene Trainings geben keine Belohnung.</p>
        <div className="flex gap-2 mt-4">
          <Button variant="ghost" className="flex-1" onClick={() => setConfirmExit(false)}>Weitermachen</Button>
          <Button variant="danger" className="flex-1" onClick={() => nav('/')}>Abbrechen</Button>
        </div>
      </Modal>
      <RewardModal reward={reward} onClose={() => nav('/')} />
      {guide && <ExerciseGuide exercises={guide} onClose={() => setGuide(null)} />}
    </div>
  )
}
