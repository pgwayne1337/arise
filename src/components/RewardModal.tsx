import { useEffect, useState, type ReactNode } from 'react'
import { useSpeciesCry } from '../lib/sound'
import { MAX_LEVEL } from '../pokemon/meta'
import { usePokemon, type CatchResult, type FighterResult } from '../pokemon/PokemonProvider'
import { TypeBackground } from '../pokemon/TypeBackground'
import { PokeImg, RankBadge, TypeBadges } from '../pokemon/ui'
import { useTheme } from '../theme/ThemeProvider'
import { Button, Modal } from './ui'

export interface Reward {
  points: number
  xp: Record<string, number>
  multiplier?: number
  streak?: number
  unlocked?: string[]
  catch?: CatchResult | null
  fighter?: FighterResult | null
  bonus_xp?: number
}

/** Belohnung: erst die Fang-Sequenz (falls gefangen), dann Münzen, XP und Kampf-Pokémon */
export function RewardModal({ reward, onClose, title = 'Geschafft!', fighterLabel = 'Kampf-Pokémon', footer }: {
  reward: Reward | null; onClose: () => void; title?: string; fighterLabel?: string; footer?: ReactNode
}) {
  const [step, setStep] = useState<'catch' | 'summary'>('summary')
  useEffect(() => setStep(reward?.catch ? 'catch' : 'summary'), [reward])
  if (!reward) return null
  if (step === 'catch' && reward.catch) {
    return <CatchStep c={reward.catch} onNext={() => setStep('summary')} />
  }
  return <Summary reward={reward} onClose={onClose} title={title} fighterLabel={fighterLabel} footer={footer} />
}

function CatchStep({ c, onNext }: { c: CatchResult; onNext: () => void }) {
  const { species, mine } = usePokemon()
  const cry = useSpeciesCry()
  const sp = species[c.dex]
  const [revealed, setRevealed] = useState(false)

  useEffect(() => {
    const h = setTimeout(() => setRevealed(true), 1500)
    return () => clearTimeout(h)
  }, [])
  useEffect(() => {
    if (revealed) cry(sp)
  }, [revealed, sp, cry])

  const count = mine[c.dex]?.caught_count
  return (
    <Modal open title={revealed && sp ? `${sp.name_de} gefangen!` : 'Fangversuch …'} onClose={() => revealed && onNext()}>
      <div className="flex flex-col items-center text-center">
        <TypeBackground element={revealed && sp ? sp.type1 : 'normal'} isShiny={revealed && c.shiny} showPlatform={revealed}
          className="w-full h-60 rounded-card">
          {!revealed || !sp ? (
            <div className="w-full h-full flex items-center justify-center"><Ball /></div>
          ) : (
            <button type="button" onClick={() => cry(sp)} aria-label={`${sp.name_de} rufen`}
              className="poke-pop w-full h-full flex items-end justify-center pb-3">
              <PokeImg sp={sp} size={190} shiny={c.shiny} />
            </button>
          )}
        </TypeBackground>
        {revealed && sp && (
          <>
            <div className="flex items-center gap-2 mt-2">
              <TypeBadges sp={sp} />
              <RankBadge rank={c.rank} />
            </div>
            {c.shiny && <p className="mt-2 font-display font-black text-amber-600">Schillernd!</p>}
            {c.new && <p className="mt-2 font-semibold">Neu im Pokédex · Rang {c.rank}, max. Lv. {MAX_LEVEL[c.rank]}</p>}
            {c.upgraded && <p className="mt-2 font-semibold">Rang-Aufstieg: jetzt Rang {c.rank}, max. Lv. {MAX_LEVEL[c.rank]}. Das Level bleibt.</p>}
            {!c.new && !c.upgraded && <p className="mt-2 text-sm text-muted">Schon im Pokédex{count ? ` · ${count}× gefangen` : ''}</p>}
          </>
        )}
      </div>
      <Button className="w-full mt-4" disabled={!revealed} onClick={onNext}>Weiter</Button>
    </Modal>
  )
}

/** Eigener, schlichter Fangball (CSS) */
function Ball() {
  return (
    <div className="poke-shake relative w-20 h-20 rounded-full overflow-hidden border-4 border-slate-900" aria-hidden>
      <div className="absolute inset-x-0 top-0 h-1/2" style={{ background: '#EF4444' }} />
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-white" />
      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-2 bg-slate-900" />
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-white border-4 border-slate-900" />
    </div>
  )
}

function Summary({ reward, onClose, title, fighterLabel, footer }: { reward: Reward; onClose: () => void; title: string; fighterLabel: string; footer?: ReactNode }) {
  const { t, trackName, trackSubtitle, trackColor } = useTheme()
  const { species } = usePokemon()
  const f = reward.fighter
  const fsp = f ? species[f.dex] : undefined
  return (
    <Modal open title={title} onClose={onClose}>
      {reward.points > 0 && (
        <p className="text-3xl font-display font-black text-primary tabular">
          +{reward.points} {t('currency_short')}
        </p>
      )}
      {reward.multiplier && reward.multiplier > 1 && <p className="text-sm text-muted">Bonus ×{Number(reward.multiplier).toFixed(2)}</p>}
      {reward.streak != null && <p className="mt-1">{t('streak')}: {reward.streak} {reward.streak === 1 ? 'Tag' : 'Tage'}</p>}
      <div className="mt-3 space-y-1">
        {Object.entries(reward.xp ?? {}).map(([track, xp]) => (
          <div key={track} className="flex justify-between">
            <span style={{ color: trackColor(track) }} className="font-semibold">Bereich {trackSubtitle(track) || trackName(track)}</span>
            <span className="tabular">+{xp} XP</span>
          </div>
        ))}
      </div>
      {f && fsp && (
        <div className="mt-4 p-3 rounded-card bg-bg flex items-center gap-3">
          <PokeImg sp={fsp} size={56} thumb />
          <div className="flex-1">
            <p className="text-xs text-muted">{fighterLabel}</p>
            <p className="font-semibold">{fsp.name_de}</p>
            <p className="text-sm tabular">
              {f.level_after > f.level_before ? <span className="font-bold text-primary">Lv. {f.level_before} → {f.level_after}</span> : <>Lv. {f.level_after}</>}
              {f.xp > 0 && <span className="text-muted"> · +{f.xp} XP</span>}
            </p>
            {f.xp === 0 && f.level_after >= f.max_level && (
              <p className="text-xs text-muted">Höchstlevel erreicht. Fang es auf einem höheren Rang, um weiterzuleveln.</p>
            )}
            {(reward.bonus_xp ?? 0) > 0 && <p className="text-xs text-muted">inkl. {reward.bonus_xp} Bonus-XP für den doppelten Fang</p>}
          </div>
        </div>
      )}
      {reward.unlocked && reward.unlocked.length > 0 && (
        <div className="mt-4 p-3 rounded-card bg-accent/20">
          <p className="font-display font-bold">{t('unlock_reveal')}</p>
          {reward.unlocked.map((id) => (
            <p key={id} style={{ color: trackColor(id) }} className="font-semibold">{trackName(id)}</p>
          ))}
        </div>
      )}
      {footer}
      <Button className="w-full mt-5" onClick={onClose}>Weiter</Button>
    </Modal>
  )
}
