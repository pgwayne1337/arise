import { useTheme } from '../theme/ThemeProvider'
import { Button, Modal } from './ui'

export interface Reward {
  points: number
  xp: Record<string, number>
  multiplier?: number
  streak?: number
  unlocked?: string[]
}

export function RewardModal({ reward, onClose }: { reward: Reward | null; onClose: () => void }) {
  const { t, trackName, trackColor } = useTheme()
  if (!reward) return null
  return (
    <Modal open title="Geschafft!" onClose={onClose}>
      <p className="text-3xl font-display font-black text-primary tabular">
        +{reward.points} {t('currency_short')}
      </p>
      {reward.multiplier && reward.multiplier > 1 && <p className="text-sm text-muted">Bonus ×{Number(reward.multiplier).toFixed(2)}</p>}
      {reward.streak != null && <p className="mt-1">{t('streak')}: {reward.streak} {reward.streak === 1 ? 'Tag' : 'Tage'}</p>}
      <div className="mt-3 space-y-1">
        {Object.entries(reward.xp).map(([track, xp]) => (
          <div key={track} className="flex justify-between">
            <span style={{ color: trackColor(track) }} className="font-semibold">{trackName(track)}</span>
            <span className="tabular">+{xp} XP</span>
          </div>
        ))}
      </div>
      {reward.unlocked && reward.unlocked.length > 0 && (
        <div className="mt-4 p-3 rounded-card bg-accent/20">
          <p className="font-display font-bold">{t('unlock_reveal')}</p>
          {reward.unlocked.map((id) => (
            <p key={id} style={{ color: trackColor(id) }} className="font-semibold">{trackName(id)}</p>
          ))}
        </div>
      )}
      <Button className="w-full mt-5" onClick={onClose}>Weiter</Button>
    </Modal>
  )
}
