import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Missions } from '../components/Missions'
import { RewardModal, type Reward } from '../components/RewardModal'
import { Button, Card, ErrorText, Modal, ProgressBar, SectionTitle, TrackAvatar } from '../components/ui'
import { streakMultiplier } from '../engine/streak'
import { useAuth } from '../lib/auth'
import { WEEKDAYS, addDays, mondayOf, todayLocal } from '../lib/date'
import { errorMessage } from '../lib/errors'
import { useGame } from '../lib/game'
import { useCry, useSpeciesCry } from '../lib/sound'
import { isQuestUnlocked, questMatchesTrack, trackLevel } from '../lib/selectors'
import { supabase } from '../lib/supabase'
import type { Quest } from '../lib/types'
import { usePokemon } from '../pokemon/PokemonProvider'
import { TypeBackground } from '../pokemon/TypeBackground'
import { PokeImg, PokeLevelBar, RankBadge } from '../pokemon/ui'
import { useTheme } from '../theme/ThemeProvider'

const ORDER_STATUS: Record<string, string> = { ordered: 'Bestellt', planned: 'Eingeplant', cooking: 'Wird gekocht' }

export function Home() {
  const { profile } = useAuth()
  const game = useGame()
  const { t, trackName, trackSubtitle, trackColor, skinLabel, theme } = useTheme()
  const cry = useCry()
  const speciesCry = useSpeciesCry()
  const poke = usePokemon()
  const [reward, setReward] = useState<Reward | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [quests, setQuests] = useState<Quest[]>([])

  useEffect(() => {
    supabase.from('quests').select('*').eq('active', true).order('est_duration_min').then(({ data }) => setQuests((data ?? []) as Quest[]))
  }, [])

  const mainId = profile?.primary_track_id ?? null
  const mainTrack = game.tracks.find((tr) => tr.id === mainId)
  const mainMon = mainId && poke.team[mainId] ? poke.mine[poke.team[mainId]] : undefined
  const mainSp = mainMon ? poke.species[mainMon.dex] : undefined
  const lvl = mainId ? trackLevel(game.progress, mainId, game.config?.xp_exponent) : null
  const today = todayLocal()
  const monday = mondayOf(today)
  const yesterday = game.week.find((d) => d.date === addDays(today, -1))
  const adhoc = quests.filter((q) => q.is_custom)
  const suggestions = quests.filter((q) => !q.is_custom && questMatchesTrack(q, mainTrack) && isQuestUnlocked(q, game.tracks, game.progress))
    // Trainings des eigenen Bereichs vor Kombis (sort ist stabil, Dauer bleibt aufsteigend)
    .sort((a, b) => Number(b.recommended_track_ids?.[0] === mainId) - Number(a.recommended_track_ids?.[0] === mainId)).slice(0, 3)

  async function doDaily(id: string) {
    setBusy(true)
    setError('')
    const { data, error } = await supabase.rpc('complete_daily', { p_daily_id: id })
    setBusy(false)
    if (error) return setError(errorMessage(error))
    const r = data as Reward
    setReward(r)
    // Tagesaufgaben sind häufig: Ruf nur bei neuer Entwicklung
    if (r.unlocked?.length) cry(r.unlocked[0])
    void game.refresh()
  }

  const dailyOptions = [game.today?.daily_quest_id, game.today?.alt_daily_quest_id]
    .map((id) => game.dailies.find((d) => d.id === id))
    .filter((d): d is NonNullable<typeof d> => Boolean(d))

  return (
    <div>
      <header className="flex items-center justify-between mb-4">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted">{t('profile_title')}</p>
          <h1 className="font-display text-2xl font-black">{profile?.display_name}</h1>
        </div>
        <Link to="/profile" className="text-right">
          <p className="font-display text-xl font-bold tabular">{game.balance} {t('currency_short')}</p>
          <p className="text-xs text-muted">Einstellungen</p>
        </Link>
      </header>

      <Card>
        {mainId && lvl && mainSp && mainMon ? (
          <div className="flex gap-4 items-center">
            <TypeBackground element={mainSp.type1} isShiny={mainMon.show_shiny} className="shrink-0 rounded-card w-28 h-28">
              <button type="button" aria-label={`${mainSp.name_de} rufen`} className="w-full h-full flex items-end justify-center pb-2 transition-transform active:scale-90"
                onClick={() => speciesCry(mainSp)}>
                <PokeImg sp={mainSp} size={92} shiny={mainMon.show_shiny} />
              </button>
            </TypeBackground>
            <div className="flex-1 min-w-0">
              <p className="text-xs uppercase tracking-wide text-muted">Main · {trackSubtitle(mainId) || trackName(mainId)}</p>
              <p className="font-display text-xl font-bold flex items-center gap-2">{mainSp.name_de} <RankBadge rank={mainMon.best_rank} /></p>
              <div className="mt-1"><PokeLevelBar p={mainMon} /></div>
              <p className="text-xs text-muted mt-2">Bereich Level {lvl.level} · {theme.tierNames[lvl.tier]}</p>
              <div className="mt-1"><ProgressBar value={lvl.progress} color={trackColor(mainId)} /></div>
            </div>
          </div>
        ) : mainId && lvl ? (
          <div className="flex gap-4 items-center">
            <button type="button" aria-label={`${trackName(mainId)} rufen`} className="transition-transform active:scale-90" onClick={() => cry(mainId)}>
              <TrackAvatar name={trackName(mainId)} color={trackColor(mainId)} size={64} image={game.assets[mainId]} trackId={mainId} />
            </button>
            <div className="flex-1">
              <p className="font-display text-xl font-bold">{trackName(mainId)}</p>
              <p className="text-sm text-muted">Level {lvl.level} · {theme.tierNames[lvl.tier]}</p>
              <div className="mt-2"><ProgressBar value={lvl.progress} /></div>
              <p className="text-xs text-muted mt-1 tabular">{lvl.xpIntoLevel} / {lvl.xpForNext} XP</p>
            </div>
          </div>
        ) : (
          <div>
            {game.assets.base && (
              <button type="button" aria-label={`${skinLabel} rufen`} className="transition-transform active:scale-90" onClick={() => cry('base')}>
                <img src={game.assets.base} alt={skinLabel} className="w-20 h-20 object-contain mb-2" />
              </button>
            )}
            <p className="font-display text-lg font-bold">{skinLabel} wartet auf dich</p>
            <p className="text-sm text-muted mb-3">Wähle im Tab {t('tab_progress')} deinen Hauptfokus.</p>
            <Link to="/progress"><Button>Hauptfokus wählen</Button></Link>
          </div>
        )}
      </Card>

      <SectionTitle>{t('streak')}: {game.streak} {game.streak === 1 ? 'Tag' : 'Tage'} · ×{streakMultiplier(game.streak).toFixed(2)}</SectionTitle>
      <div className="grid grid-cols-7 gap-1.5">
        {WEEKDAYS.map((wd, i) => {
          const date = addDays(monday, i)
          const row = game.week.find((d) => d.date === date)
          const state = row?.state ?? (date > today ? 'future' : 'open')
          const style: Record<string, string> = {
            done: 'bg-primary text-on-primary',
            freeze: 'bg-sky-200 text-sky-900',
            paused: 'bg-slate-200 text-slate-700',
            missed: 'bg-line text-muted line-through',
            open: date === today ? 'border-2 border-primary text-fg' : 'border border-line text-muted',
            future: 'border border-dashed border-line text-muted',
          }
          const mark: Record<string, string> = { done: '✓', freeze: '❄', paused: '–', missed: '✕', open: '', future: '' }
          return (
            <div key={date} className={`rounded-lg py-2 text-center text-xs ${style[state]}`}>
              <div>{wd}</div>
              <div className="font-bold h-4">{mark[state]}</div>
            </div>
          )
        })}
      </div>

      <SectionTitle>{t('daily')}</SectionTitle>
      {game.today?.state === 'done' ? (
        <Card><p className="font-semibold">Für heute erledigt. Morgen geht es weiter.</p></Card>
      ) : (
        <div className="space-y-2">
          {dailyOptions.map((d) => (
            <Card key={d.id} className="flex items-center gap-3">
              <div className="flex-1">
                <p className="text-xs text-muted">{d.kind === 'exercise' ? 'Übung' : 'Tagesziel'}</p>
                <p className="font-semibold">{d.title}</p>
                {d.fallback && <p className="text-xs text-muted">Leichter: {d.fallback}</p>}
              </div>
              <Button disabled={busy} onClick={() => doDaily(d.id)}>Erledigt</Button>
            </Card>
          ))}
          <p className="text-xs text-muted">Eine der beiden reicht.</p>
        </div>
      )}
      <ErrorText>{error}</ErrorText>

      <Missions />

      {yesterday?.state === 'missed' && game.today?.state !== 'done' && (
        <Card className="mt-3">
          <p className="font-semibold">Comeback</p>
          <p className="text-sm text-muted">Gestern hat es nicht geklappt. Mit der heutigen Daily startet die Serie neu.</p>
        </Card>
      )}

      {game.activeOrders.length > 0 && (
        <>
          <SectionTitle>Bestellungen</SectionTitle>
          {game.activeOrders.map((o) => (
            <Card key={o.id} className="mb-2 flex justify-between">
              <span>{o.title_snapshot}</span>
              <span className="font-semibold text-primary">{ORDER_STATUS[o.status] ?? o.status}</span>
            </Card>
          ))}
        </>
      )}

      {adhoc.length > 0 && (
        <>
          <SectionTitle>Vom {t('game_master')}</SectionTitle>
          {adhoc.map((q) => <QuestRow key={q.id} quest={q} />)}
        </>
      )}

      <SectionTitle>Vorschläge</SectionTitle>
      {suggestions.map((q) => <QuestRow key={q.id} quest={q} />)}
      <Link to="/quests" className="block text-center text-primary font-semibold mt-2">Alle {t('quests')}</Link>

      <RewardModal reward={reward} onClose={() => setReward(null)} fighterLabel="Main-Pokémon" />
      <Modal open={Boolean(game.lastSync)} title={game.lastSync?.freezes_used ? `${t('streak_freeze')} eingesetzt` : 'Serie unterbrochen'} onClose={game.clearSync}>
        {game.lastSync?.freezes_used ? (
          <p>Dein {t('streak_freeze')} hat deine Serie geschützt ({game.lastSync.freezes_used}×). Im {t('shop')} kannst du nachkaufen.</p>
        ) : (
          <p>Die Serie ist zurückgesetzt. Punkte, XP und Level bleiben. Mit der heutigen Daily geht es direkt weiter.</p>
        )}
        <div className="flex gap-2 mt-4">
          {game.lastSync?.freezes_used ? <Link to="/shop" className="flex-1" onClick={game.clearSync}><Button className="w-full">Zum {t('shop')}</Button></Link> : null}
          <Button variant="ghost" className="flex-1" onClick={game.clearSync}>OK</Button>
        </div>
      </Modal>
    </div>
  )
}

export function QuestRow({ quest, locked = false }: { quest: Quest; locked?: boolean }) {
  const { trackColor, theme } = useTheme()
  const { encounters, species, mine, team } = usePokemon()
  const { profile } = useAuth()
  const mainTrack = Object.entries(quest.track_xp_splits_json ?? {}).sort((a, b) => b[1] - a[1])[0]?.[0]
  const enc = locked ? undefined : encounters[quest.id]
  const sp = enc ? species[enc.dex] : undefined
  const owned = sp ? mine[sp.dex] : undefined
  // Angreifer: Team-Slot des Quest-Bereichs, sonst Main
  const fighterDex = team[quest.recommended_track_ids?.[0] ?? ''] ?? (profile?.primary_track_id ? team[profile.primary_track_id] : undefined)
  const fsp = fighterDex ? species[fighterDex] : undefined
  return (
    <Link to={`/quest/${quest.id}`}>
      <Card className={`mb-2 flex items-center gap-3 ${locked ? 'text-muted' : ''}`}>
        <div className="w-1.5 self-stretch rounded-full" style={{ background: mainTrack ? trackColor(quest.recommended_track_ids?.[0] ?? mainTrack) : undefined }} />
        {sp && <PokeImg sp={sp} size={48} thumb />}
        <div className="flex-1 min-w-0">
          <p className="font-semibold">{quest.title}</p>
          <p className="text-xs text-muted">{quest.video_id && <span className="font-bold text-primary">Video · </span>}{quest.est_duration_min} Min. · {quest.total_xp} XP</p>
          {locked && <p className="text-xs mt-0.5 font-semibold">Ab {theme.tierNames[quest.min_tier_code]}</p>}
          {sp && (
            <p className="text-xs mt-0.5 flex items-center gap-1.5 flex-wrap">
              {fsp && <span className="text-muted">{fsp.name_de} gegen</span>}
              <span className="font-semibold">{sp.name_de}</span>
              {owned ? <span className="text-muted">gefangen</span> : <span className="font-bold text-primary">NEU</span>}
              {enc?.shiny_chance && <span className="text-amber-600 font-semibold">Shiny-Chance</span>}
            </p>
          )}
        </div>
        <span className="font-display font-bold text-primary tabular">+{quest.base_points}</span>
      </Card>
    </Link>
  )
}
