import { HashRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { Admin } from './admin/Admin'
import { Backdrop } from './components/Backdrop'
import { TabBar } from './components/TabBar'
import { Button } from './components/ui'
import { AuthProvider, useAuth } from './lib/auth'
import { GameProvider } from './lib/game'
import { PokemonProvider } from './pokemon/PokemonProvider'
import { Body } from './screens/Body'
import { Home } from './screens/Home'
import { Login } from './screens/Login'
import { Profile } from './screens/Profile'
import { Progress } from './screens/Progress'
import { QuestPlayer } from './screens/QuestPlayer'
import { Quests } from './screens/Quests'
import { Shop } from './screens/Shop'
import { ThemeProvider } from './theme/ThemeProvider'

function Shell() {
  return (
    <div className="mx-auto max-w-lg px-4 pt-safe pb-24">
      <Outlet />
      <TabBar />
    </div>
  )
}

function Plain({ wide = false }: { wide?: boolean }) {
  return (
    <div className={`mx-auto ${wide ? 'max-w-5xl' : 'max-w-lg'} px-4 pt-safe pb-8`}>
      <Outlet />
    </div>
  )
}

function Gate() {
  const { session, profile, loading, profileError, reloadProfile, signOut } = useAuth()
  if (loading) return <div className="min-h-screen flex items-center justify-center text-muted">Lade …</div>
  if (!session) return <Login />
  if (!profile) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center">
        <p className={profileError ? 'text-red-600' : 'text-muted'}>{profileError || 'Profil wird geladen …'}</p>
        {profileError && (
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => void reloadProfile()}>Erneut versuchen</Button>
            <Button variant="ghost" onClick={() => void signOut()}>Abmelden</Button>
          </div>
        )}
      </div>
    )
  }

  const isAdmin = profile.role === 'admin'
  return (
    <ThemeProvider themeId={profile.active_theme_id} primaryTrackId={profile.primary_track_id} skinEnabled={profile.dynamic_track_skin_enabled}>
      <GameProvider>
        <PokemonProvider>
        <Backdrop />
        <Routes>
          <Route path="/quest/:id" element={<QuestPlayer />} />
          <Route element={<Plain />}>
            <Route path="/profile" element={<Profile />} />
          </Route>
          <Route element={<Plain wide />}>
            <Route path="/admin" element={isAdmin ? <Admin /> : <Navigate to="/" />} />
          </Route>
          <Route element={<Shell />}>
            <Route path="/" element={isAdmin ? <Navigate to="/admin" /> : <Home />} />
            <Route path="/quests" element={<Quests />} />
            <Route path="/progress" element={<Progress />} />
            <Route path="/shop" element={<Shop />} />
            <Route path="/body" element={<Body />} />
          </Route>
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
        </PokemonProvider>
      </GameProvider>
    </ThemeProvider>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <Gate />
      </HashRouter>
    </AuthProvider>
  )
}
