import { Link } from 'react-router-dom'
import { Button, Card, SectionTitle } from '../components/ui'
import { useBackdropSetting } from '../components/Backdrop'
import { useAuth } from '../lib/auth'
import { useSoundSetting } from '../lib/sound'
import { THEMES, useTheme } from '../theme/ThemeProvider'

export function Profile() {
  const { profile, updateProfile, signOut } = useAuth()
  const { t } = useTheme()
  const [backdrop, setBackdrop] = useBackdropSetting()
  const [sounds, setSounds] = useSoundSetting()
  if (!profile) return null
  return (
    <div>
      <Link to="/" className="inline-block text-muted py-2 pr-4">← Zurück</Link>
      <h1 className="font-display text-2xl font-black my-3">Einstellungen</h1>

      <SectionTitle>Theme</SectionTitle>
      <div className="grid grid-cols-2 gap-2">
        {Object.values(THEMES).map((th) => (
          <button key={th.id} onClick={() => void updateProfile({ active_theme_id: th.id })}
            className={`p-3 rounded-card border text-left ${profile.active_theme_id === th.id ? 'border-primary border-2' : 'border-line'}`}>
            <div className="flex gap-1 mb-2">
              {[th.colors.primary, th.colors.accent, th.colors.bg].map((c) => <span key={c} className="w-5 h-5 rounded-full border border-line" style={{ background: c }} />)}
            </div>
            <span className="font-semibold">{th.name}</span>
          </button>
        ))}
      </div>

      <Card className="mt-3 flex items-center justify-between">
        <div>
          <p className="font-semibold">Farben vom Hauptfokus</p>
          <p className="text-xs text-muted">Aus: immer das neutrale Basis-Theme</p>
        </div>
        <input type="checkbox" className="w-6 h-6" checked={profile.dynamic_track_skin_enabled}
          onChange={(e) => void updateProfile({ dynamic_track_skin_enabled: e.target.checked })} />
      </Card>

      <Card className="mt-3 flex items-center justify-between">
        <div>
          <p className="font-semibold">Bewegter Hintergrund</p>
          <p className="text-xs text-muted">Nur auf diesem Gerät. Aus spart Akku.</p>
        </div>
        <input type="checkbox" className="w-6 h-6" checked={backdrop} onChange={(e) => setBackdrop(e.target.checked)} />
      </Card>

      <Card className="mt-3 flex items-center justify-between">
        <div>
          <p className="font-semibold">Sounds</p>
          <p className="text-xs text-muted">Bei Workout-Start, Abschluss und neuen Rängen. Nur auf diesem Gerät.</p>
        </div>
        <input type="checkbox" className="w-6 h-6" checked={sounds} onChange={(e) => setSounds(e.target.checked)} />
      </Card>

      {profile.role === 'admin' && (
        <>
          <SectionTitle>{t('game_master')}</SectionTitle>
          <Link to="/admin"><Button className="w-full">Game-Master-Bereich</Button></Link>
        </>
      )}

      <SectionTitle>Konto</SectionTitle>
      <Button variant="ghost" className="w-full" onClick={() => void signOut()}>Abmelden</Button>
    </div>
  )
}
