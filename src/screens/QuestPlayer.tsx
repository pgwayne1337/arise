import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ExerciseBody, ExerciseGuide } from '../components/ExerciseGuide'
import { QuestRating } from '../components/QuestRating'
import { RewardModal, type Reward } from '../components/RewardModal'
import { Button, Card, ErrorText, Modal } from '../components/ui'
import { formatDuration } from '../lib/date'
import { errorMessage } from '../lib/errors'
import { useGame } from '../lib/game'
import { useAuth } from '../lib/auth'
import { isQuestUnlocked } from '../lib/selectors'
import { useCry, useSpeciesCry } from '../lib/sound'
import { supabase } from '../lib/supabase'
import { youtubeEmbedUrl, youtubeUrl } from '../lib/youtube'
import type { Exercise, Quest, QuestRating as Rating, Segment } from '../lib/types'
import { usePokemon } from '../pokemon/PokemonProvider'
import { PokeImg, TypeBadges } from '../pokemon/ui'
import { useTheme } from '../theme/ThemeProvider'

const KIND_LABEL = { warmup: 'Aufwärmen', work: 'Belastung', rest: 'Pause', cooldown: 'Cool-down' }

// Kurze Signaltöne über WebAudio (kein Asset nötig)
let audioCtx: AudioContext | null = null
function beep(freq: number, ms: number, delayMs = 0) {
  try {
    audioCtx ??= new AudioContext()
    if (audioCtx.state === 'suspended') void audioCtx.resume()
    const osc = audioCtx.createOscillator()
    const gain = audioCtx.createGain()
    const at = audioCtx.currentTime + delayMs / 1000
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.3, at)
    gain.gain.exponentialRampToValueAtTime(0.001, at + ms / 1000)
    osc.connect(gain).connect(audioCtx.destination)
    osc.start(at)
    osc.stop(at + ms / 1000)
  } catch {
    /* Ton ist optional */
  }
}

const PreviewNote = () => <p className="text-xs font-semibold text-center rounded-full border border-line bg-surface py-1.5 mb-2">Vorschau, es wird nichts gebucht</p>

export function QuestPlayer() {
  const { id } = useParams()
  const nav = useNavigate()
  const game = useGame()
  const cry = useCry()
  const speciesCry = useSpeciesCry()
  const { profile } = useAuth()
  // Der GM sieht denselben Bildschirm wie die Spielerin, gebucht wird nichts
  const preview = profile?.role === 'admin'
  const poke = usePokemon()
  const { t, trackName, theme } = useTheme()
  const [quest, setQuest] = useState<Quest | null>(null)
  const [index, setIndex] = useState(-1) // -1 = Übersicht
  const [remaining, setRemaining] = useState(0)
  const [paused, setPaused] = useState(false)
  // Nach jedem abgelaufenen Timer wartet der Player, bis die Spielerin aktiv startet
  const [waiting, setWaiting] = useState(false)
  const [done, setDone] = useState(false)
  const [reward, setReward] = useState<Reward | null>(null)
  const [error, setError] = useState('')
  const [rating, setRating] = useState<Rating | null>(null)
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

  // Begegnung und kämpfendes Pokémon (Team-Slot des Quest-Bereichs, sonst Main)
  const enc = quest ? poke.encounters[quest.id] : undefined
  const encSp = enc ? poke.species[enc.dex] : undefined
  const fightTrack = quest?.recommended_track_ids?.[0] ?? null
  const fighterDex = (fightTrack && poke.team[fightTrack]) || (profile?.primary_track_id ? poke.team[profile.primary_track_id] : undefined)
  const fighter = fighterDex ? poke.mine[fighterDex] : undefined
  const fighterSp = fighterDex ? poke.species[fighterDex] : undefined

  const guideFor = (sg: Segment | undefined) => (sg?.exercises ?? []).map((x) => exercises[x]).filter(Boolean)

  const segments = useMemo(() => quest?.segments_json ?? [], [quest])
  const seg = index >= 0 ? segments[index] : undefined
  const totalSec = segments.reduce((s, x) => s + x.seconds, 0)

  /** Abschnitt anzeigen, aber erst nach Tippen auf "Starten" laufen lassen */
  const goTo = useCallback(
    (i: number) => {
      if (i >= segments.length) {
        setDone(true)
        setIndex(segments.length)
        return
      }
      setIndex(i)
      setRemaining(segments[i].seconds)
      setPaused(false)
      setWaiting(true)
      lastBeep.current = -1
    },
    [segments],
  )

  const run = useCallback(
    (i: number) => {
      endAt.current = Date.now() + segments[i].seconds * 1000
      lastBeep.current = -1
      setWaiting(false)
      beep(segments[i].kind === 'work' ? 880 : 523, 250)
    },
    [segments],
  )

  function start() {
    startedAt.current = Date.now()
    navigator.wakeLock?.request('screen').then((l) => (wakeLock.current = l)).catch(() => {})
    goTo(0)
    if (!quest?.video_id) run(0) // Videotraining: kein Timer, das Video gibt den Takt vor
    // Ruf des kämpfenden Pokémon, sonst der des Bereichs
    if (fighterSp?.cry_url || fighterSp?.cry_legacy_url) speciesCry(fighterSp)
    else cry(fightTrack)
  }

  useEffect(() => () => void wakeLock.current?.release().catch(() => {}), [])

  // Zeitbasis über Date.now(), damit der Timer auch nach Hintergrund stimmt
  useEffect(() => {
    if (index < 0 || done || paused || waiting) return
    const h = setInterval(() => {
      const left = Math.ceil((endAt.current - Date.now()) / 1000)
      setRemaining(Math.max(0, left))
      // Letzte 5 Sekunden ankündigen, letzte Sekunde höher
      if (left <= 5 && left > 0 && lastBeep.current !== left) {
        lastBeep.current = left
        beep(left === 1 ? 990 : 660, 150)
      }
      if (left <= 0) {
        // Ende: Doppelton, dann anhalten
        beep(1046, 220)
        beep(1318, 320, 240)
        goTo(index + 1)
      }
    }, 200)
    return () => clearInterval(h)
  }, [index, done, paused, waiting, goTo])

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
    const r = data as Reward
    setReward(r)
    // Mit Fang spielt die Fang-Sequenz den Ruf des gefangenen Pokémon
    if (!r.catch) cry(r.unlocked?.[0])
    void game.refresh()
  }

  /** Bewertung (falls gewählt) speichern und zur Startseite */
  async function leave(r: Rating | null) {
    if (quest && r) {
      setError('')
      const { error } = await supabase.rpc('rate_quest', { p_quest_id: quest.id, p_rating: r })
      if (error) return setError(errorMessage(error))
    }
    nav('/')
  }
  // Eigene Aufgaben des GM sind einmalig und werden nicht bewertet
  const canRate = !preview && quest?.is_custom === false

  if (!quest) return <div className="p-6 text-muted">Lade …</div>

  if (index < 0) {
    return (
      <div className="px-4 pt-safe pb-8 max-w-lg mx-auto">
        {preview && <PreviewNote />}
        <button onClick={() => nav(-1)} className="text-muted mb-3 py-2 pr-4">← Zurück</button>
        <h1 className="font-display text-2xl font-black">{quest.title}</h1>
        <p className="text-muted mt-1">{quest.description}</p>
        <p className="mt-3 text-sm">{quest.video_id && <span className="font-bold text-primary">Videotraining · </span>}{quest.est_duration_min} Min. · +{quest.base_points} {t('currency_short')} · {quest.total_xp} XP</p>
        <div className="flex flex-wrap gap-2 mt-2">
          {Object.entries(quest.track_xp_splits_json).filter(([, v]) => v > 0).map(([k, v]) => (
            <span key={k} className="text-xs px-2 py-1 rounded-full bg-line">{trackName(k)} {v} %</span>
          ))}
        </div>
        {encSp && (
          <Card className="mt-4 flex items-center gap-3">
            <button type="button" onClick={() => speciesCry(encSp)} aria-label={`${encSp.name_de} rufen`} className="shrink-0 transition-transform active:scale-95">
              <PokeImg sp={encSp} size={96} />
            </button>
            <div className="flex-1 min-w-0">
              <p className="text-xs uppercase tracking-wide text-muted">Wildes Pokémon</p>
              <p className="font-display text-lg font-bold flex items-center gap-2">{encSp.name_de}</p>
              <p className="flex items-center gap-2"><TypeBadges sp={encSp} small /><span className="text-xs text-muted">Seltenheit {encSp.rank}</span></p>
              <p className="text-xs mt-1">
                {poke.mine[encSp.dex] ? <span className="text-muted">Schon gefangen ({poke.mine[encSp.dex].caught_count}×)</span> : <span className="font-bold text-primary">Neu im Pokédex</span>}
                {enc?.shiny_chance && <span className="text-amber-600 font-semibold"> · Shiny-Chance 10 %</span>}
              </p>
              <p className="text-xs text-muted mt-1">Schaffst du das Training, fängst du es.</p>
            </div>
          </Card>
        )}
        {fighterSp && fighter && (
          <p className="text-sm mt-2 flex items-center gap-2">
            <PokeImg sp={fighterSp} size={28} thumb />
            <span>Es kämpft <b>{fighterSp.name_de}</b> (Lv. {fighter.level}/{fighter.max_level}) und bekommt die XP.</span>
          </p>
        )}
        {quest.video_id ? (
          <Card className="mt-4"><p className="text-sm">Das ganze Training läuft im Video. Du machst mit und bestätigst am Ende. Du brauchst Internet.</p></Card>
        ) : (
          <>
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
          </>
        )}
        {preview || isQuestUnlocked(quest, game.tracks, game.progress)
          ? <Button className="w-full mt-4 py-4 text-lg" onClick={start}>{t('quest_start')}</Button>
          : <Card className="mt-4 text-center"><p className="font-semibold">Spielbar ab {theme.tierNames[quest.min_tier_code]}</p></Card>}
        {guide && <ExerciseGuide exercises={guide} onClose={() => setGuide(null)} />}
      </div>
    )
  }

  const next = segments[index + 1]
  const elapsed = segments.slice(0, Math.max(0, index)).reduce((s, x) => s + x.seconds, 0) + (seg ? seg.seconds - remaining : 0)

  const currentGuide = guideFor(seg)
  const nextGuide = guideFor(next)
  // In Pausen schon die nächste Übung zeigen, damit sie sich vorbereiten kann
  const shownGuide = seg?.kind === 'rest' ? nextGuide : currentGuide

  return (
    <div className="min-h-screen flex flex-col px-4 pt-safe pb-safe max-w-lg mx-auto">
      {preview && <PreviewNote />}
      <div className="flex justify-between items-center">
        <button onClick={() => (preview ? nav(-1) : done ? nav('/') : setConfirmExit(true))} className="text-muted py-2 pr-4">✕ Beenden</button>
        {!quest.video_id && <span className="text-sm text-muted tabular">{formatDuration(elapsed)} / {formatDuration(totalSec)}</span>}
      </div>
      {!quest.video_id && (
        <div className="h-1.5 bg-line rounded-full mt-1 overflow-hidden">
          <div className="h-full bg-primary transition-all" style={{ width: `${(elapsed / totalSec) * 100}%` }} />
        </div>
      )}

      {done ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center">
          <p className="font-display text-3xl font-black">{quest.title}</p>
          <p className="text-muted mt-2">abgeschlossen</p>
          {preview ? (
            <>
              <p className="text-sm mt-4">Hier holt die Spielerin ihre Belohnung ab: +{quest.base_points} {t('currency_short')} und {quest.total_xp} XP.</p>
              <div className="w-full max-w-sm"><QuestRating value={rating} onChange={setRating} /></div>
              <Button className="mt-4 px-8 py-4 text-lg" onClick={() => nav(-1)}>Zurück zur Liste</Button>
            </>
          ) : (
            <Button className="mt-6 px-8 py-4 text-lg" onClick={finish} disabled={Boolean(reward)}>Belohnung abholen</Button>
          )}
          <ErrorText>{error}</ErrorText>
        </div>
      ) : quest.video_id ? (
        <div className="flex-1 flex flex-col">
          <h1 className="font-display text-2xl font-black mt-3">{quest.title}</h1>
          <div className="-mx-4 mt-3 bg-black aspect-video">
            <iframe className="w-full h-full" src={youtubeEmbedUrl(quest.video_id)} title={quest.title} allowFullScreen
              allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" />
          </div>
          <Card className="mt-4">
            <p className="text-sm">Mach in deinem Tempo mit. Pausieren ist jederzeit erlaubt. Was wehtut, lässt du aus.</p>
            <a href={youtubeUrl(quest.video_id)} target="_blank" rel="noreferrer" className="inline-block text-primary font-semibold mt-2 text-sm">Video startet nicht? In YouTube öffnen</a>
          </Card>
          <Button className="w-full mt-4 py-4 text-lg" onClick={() => goTo(segments.length)}>Video geschafft</Button>
        </div>
      ) : (
        seg && (
          <div className="flex-1 flex flex-col text-center">
            <p className={`mt-3 uppercase tracking-widest text-xs font-bold ${seg.kind === 'work' ? 'text-primary' : 'text-muted'}`}>{KIND_LABEL[seg.kind]}</p>
            <p className="font-display text-2xl font-black mt-1 px-2 leading-tight">{seg.label}</p>

            {shownGuide.length > 0 && (
              <div className="mt-3 flex-1 overflow-y-auto bg-surface border border-line rounded-card p-3">
                {seg.kind === 'rest' && <p className="text-xs uppercase tracking-wide text-muted mb-1 text-left">Gleich: {next?.label}</p>}
                <ExerciseBody exercises={shownGuide} compact />
              </div>
            )}

            <div className={shownGuide.length > 0 ? 'mt-3' : 'flex-1 flex flex-col justify-center'}>
              {waiting && <p className="text-sm font-semibold text-primary">Bereit? Tippe auf Starten.</p>}
              <p className={`font-mono text-7xl font-bold tabular ${!waiting && remaining <= 5 ? 'text-primary' : ''}`}>{formatDuration(remaining)}</p>
              {next && seg.kind !== 'rest' && <p className="text-muted text-sm mt-1">Danach: {next.label}</p>}
            </div>
            <div className="flex gap-2 mt-4 mb-2 justify-center">
              <Button variant="ghost" onClick={() => goTo(Math.max(0, index - 1))}>Zurück</Button>
              {waiting
                ? <Button onClick={() => run(index)} className="px-10">Starten</Button>
                : <Button onClick={togglePause} className="px-8">{paused ? 'Weiter' : 'Pause'}</Button>}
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
        {canRate && <button className="w-full mt-3 py-2 text-sm font-semibold text-primary" onClick={() => leave('too_hard')}>Abbrechen, weil es zu schwer ist</button>}
        <ErrorText>{error}</ErrorText>
      </Modal>
      <RewardModal reward={reward} onClose={() => void leave(rating)}
        footer={canRate && <><QuestRating value={rating} onChange={setRating} /><ErrorText>{error}</ErrorText></>} />
      {guide && <ExerciseGuide exercises={guide} onClose={() => setGuide(null)} />}
    </div>
  )
}
