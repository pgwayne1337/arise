import { useCallback, useEffect, useState } from 'react'
import { BACKDROP_DEFAULT, BACKDROP_MAX, BACKDROP_MIN, BackdropMedia, clampStrength, haloShadow } from '../components/Backdrop'
import { Button, Card, ErrorText, SectionTitle, TrackAvatar, inputClass } from '../components/ui'
import { useAuth } from '../lib/auth'
import { cryKey, playAudio } from '../lib/sound'
import { errorMessage } from '../lib/errors'
import { useGame } from '../lib/game'
import { supabase } from '../lib/supabase'
import type { Exercise, ThemeAsset } from '../lib/types'
import { TypeBackground } from '../pokemon/TypeBackground'
import { THEMES } from '../theme/ThemeProvider'

export async function uploadImage(path: string, file: File): Promise<string> {
  const ext = file.name.split('.').pop()?.toLowerCase() || 'png'
  const fullPath = `${path}-${Date.now()}.${ext}`
  const { error } = await supabase.storage.from('assets').upload(fullPath, file, { upsert: true, contentType: file.type })
  if (error) throw error
  return supabase.storage.from('assets').getPublicUrl(fullPath).data.publicUrl
}

export function FilePick({ onFile, label = 'Bild wählen', accept = 'image/*' }: { onFile: (f: File) => void; label?: string; accept?: string }) {
  return (
    <label className="inline-block cursor-pointer rounded-btn border border-line px-3 py-1.5 text-sm font-semibold">
      {label}
      <input type="file" accept={accept} className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
    </label>
  )
}

/** Bilder für Basis-Form und Tracks im jeweiligen Theme */
export function ThemeImages() {
  const { profile } = useAuth()
  const game = useGame()
  const [themeId, setThemeId] = useState(profile?.active_theme_id ?? 'trainer_edition')
  const [assets, setAssets] = useState<Record<string, string>>({})
  const [strength, setStrength] = useState<Record<string, number>>({})
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const theme = THEMES[themeId]

  const load = useCallback(async () => {
    const { data } = await supabase.from('theme_assets').select('*').eq('theme_id', themeId)
    const rows = (data ?? []) as ThemeAsset[]
    setAssets(Object.fromEntries(rows.map((a) => [a.asset_key, a.url])))
    setStrength(Object.fromEntries(rows.map((a) => [a.asset_key, a.strength ?? BACKDROP_DEFAULT])))
  }, [themeId])
  useEffect(() => void load(), [load])

  const slots = [{ key: 'base', name: theme.baseLabel, sub: 'Startform / ohne Hauptfokus' },
    ...Object.entries(theme.tracks).map(([key, v]) => ({ key, name: v.name, sub: v.subtitle }))]

  async function upload(key: string, file: File) {
    setBusy(key)
    setError('')
    try {
      const url = await uploadImage(`themes/${themeId}/${key}`, file)
      const { error } = await supabase.from('theme_assets').upsert({ theme_id: themeId, asset_key: key, url, updated_at: new Date().toISOString() })
      if (error) throw error
      await load()
      void game.refresh()
    } catch (e) {
      setError(errorMessage(e))
    }
    setBusy('')
  }

  async function saveStrength(key: string, value: number) {
    const { error } = await supabase.from('theme_assets').update({ strength: clampStrength(value), updated_at: new Date().toISOString() })
      .eq('theme_id', themeId).eq('asset_key', key)
    if (error) return setError(errorMessage(error))
    void game.refresh()
  }

  async function remove(key: string) {
    await supabase.from('theme_assets').delete().eq('theme_id', themeId).eq('asset_key', key)
    await load()
    void game.refresh()
  }

  return (
    <div>
      <div className="flex gap-2 mb-3">
        {Object.values(THEMES).map((th) => (
          <button key={th.id} onClick={() => setThemeId(th.id)} className={`px-3 py-1.5 rounded-full text-sm border ${themeId === th.id ? 'bg-primary text-on-primary border-primary' : 'border-line'}`}>{th.name}</button>
        ))}
      </div>
      <p className="text-sm text-muted mb-3">PNG, GIF oder WebP. Nicht quadratische Bilder werden ganz eingepasst (längste Seite = Kantenlänge). Transparenter Hintergrund sieht am besten aus.</p>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {slots.map((s) => (
          <Card key={s.key} className="flex items-center gap-3">
            <TrackAvatar name={s.name} color={theme.trackSkins[s.key]?.colors.primary ?? theme.colors.primary} size={64} image={assets[s.key]} trackId={s.key} />
            <div className="flex-1">
              <p className="font-semibold">{s.name}</p>
              <p className="text-xs text-muted">{s.sub}</p>
              <div className="flex gap-2 mt-2 items-center">
                <FilePick onFile={(f) => upload(s.key, f)} label={busy === s.key ? 'Lädt …' : assets[s.key] ? 'Ersetzen' : 'Bild wählen'} />
                {assets[s.key] && <button className="text-xs text-muted underline" onClick={() => remove(s.key)}>Entfernen</button>}
              </div>
            </div>
          </Card>
        ))}
      </div>

      <SectionTitle>Rufe (Sounds)</SectionTitle>
      <p className="text-sm text-muted mb-3">
        MP3, OGG oder WAV, am besten kurz (unter 3 Sekunden). Gespielt wird der Ruf beim Workout-Start und -Abschluss (Hauptfokus),
        beim bestandenen Rang (dieser Track) und bei einer neuen Entwicklung (die neue). Fehlt ein Ruf, kommt der der Basis-Form.
      </p>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 mb-2">
        {slots.map((s) => {
          const key = cryKey(s.key)
          return (
            <Card key={key} className="flex items-center gap-3">
              <div className="flex-1">
                <p className="font-semibold">{s.name}</p>
                <div className="flex gap-2 mt-2 items-center flex-wrap">
                  <FilePick accept="audio/*" onFile={(f) => upload(key, f)} label={busy === key ? 'Lädt …' : assets[key] ? 'Ersetzen' : 'Sound wählen'} />
                  {assets[key] && <Button variant="ghost" className="text-sm px-3 py-1" onClick={() => playAudio(assets[key])}>Abspielen</Button>}
                  {assets[key] && <button className="text-xs text-muted underline" onClick={() => remove(key)}>Entfernen</button>}
                </div>
              </div>
            </Card>
          )
        })}
      </div>

      <SectionTitle>Bewegte Hintergründe</SectionTitle>
      <p className="text-sm text-muted mb-1">
        Die App zeigt automatisch einen ruhigen Element-Hintergrund (Verlauf, Licht, langsame Partikel) zum Hauptfokus.
        Ein Upload (GIF, WebP, PNG/JPG oder MP4/WebM) liegt darunter, die Effekte und ein leichter Farbfilter im Element darüber.
        Gezeigt wird der Hintergrund zum Hauptfokus der Spielerin, sonst der Basis-Hintergrund.
        MP4 ist bei gleicher Animation meist 5–10× kleiner als GIF und schont Datenvolumen und Akku.
      </p>
      <p className="text-sm text-muted mb-3">
        Lesbarkeit: Karten bleiben deckend, Text außerhalb von Boxen bekommt einen Rand in Hintergrundfarbe, graue Texte werden dunkler. Die Deckkraft ist standardmäßig 100 % und lässt sich bei sehr unruhigen Animationen senken.
      </p>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {slots.map((s) => {
          const key = `bg_${s.key}`
          const skin = theme.trackSkins[s.key]
          const bg = skin?.colors.bg ?? theme.colors.bg
          const text = skin?.colors.text ?? theme.colors.text
          const muted = skin?.colors.muted ?? theme.colors.muted
          const surface = skin?.colors.surface ?? theme.colors.surface
          const value = strength[key] ?? BACKDROP_DEFAULT
          return (
            <Card key={key}>
              <p className="font-semibold">{s.name}</p>
              <TypeBackground element={game.tracks.find((tr) => tr.id === s.key)?.element ?? 'normal'} calm showPlatform={false}
                className="mt-2 h-40 rounded-lg border border-line"
                media={assets[key] ? <BackdropMedia url={assets[key]} strength={value} /> : undefined}>
                <div className="p-3" style={{ color: text, textShadow: haloShadow(bg) }}>
                  <p className="font-bold">Überschrift</p>
                  <p className="text-xs" style={{ color: `color-mix(in srgb, ${text} 70%, ${muted})` }}>Nebentext zum Lesen</p>
                  <div className="mt-2 rounded-lg p-2 text-xs" style={{ background: surface, textShadow: 'none' }}>Karte bleibt deckend</div>
                </div>
              </TypeBackground>
              <div className="flex gap-2 mt-2 items-center">
                <FilePick accept="image/gif,image/webp,image/png,image/jpeg,video/mp4,video/webm" onFile={(f) => upload(key, f)}
                  label={busy === key ? 'Lädt …' : assets[key] ? 'Ersetzen' : 'Datei wählen'} />
                {assets[key] && <button className="text-xs text-muted underline" onClick={() => remove(key)}>Entfernen</button>}
              </div>
              {assets[key] && (
                <label className="block mt-2 text-xs text-muted">
                  Deckkraft {value} %
                  <input type="range" className="w-full" min={BACKDROP_MIN} max={BACKDROP_MAX} step={1} value={value}
                    onChange={(e) => setStrength((m) => ({ ...m, [key]: Number(e.target.value) }))}
                    onPointerUp={() => void saveStrength(key, value)} onKeyUp={() => void saveStrength(key, value)} />
                </label>
              )}
            </Card>
          )
        })}
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  )
}

/** Übungsbibliothek: eigenes Bild und Video-Link je Übung */
export function ExerciseAdmin() {
  const [list, setList] = useState<Exercise[]>([])
  const [filter, setFilter] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [video, setVideo] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const { data } = await supabase.from('exercises').select('*').order('name')
    setList((data ?? []) as Exercise[])
  }, [])
  useEffect(() => void load(), [load])

  async function save(id: string, patch: Partial<Exercise>) {
    setError('')
    const { error } = await supabase.from('exercises').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id)
    if (error) return setError(errorMessage(error))
    await load()
  }

  async function upload(id: string, file: File) {
    setBusy(true)
    try {
      const url = await uploadImage(`exercises/${id}`, file)
      await save(id, { custom_image_url: url })
    } catch (e) {
      setError(errorMessage(e))
    }
    setBusy(false)
  }

  const visible = list.filter((e) => e.name.toLowerCase().includes(filter.toLowerCase()))
  const missing = list.filter((e) => !e.image_optional && !e.custom_image_url && e.image_urls.length === 0).length

  return (
    <div>
      <p className="text-sm text-muted mb-2">{list.length} Übungen, davon {missing} ohne Bild.</p>
      <input className={`${inputClass} mb-3`} placeholder="Suchen …" value={filter} onChange={(e) => setFilter(e.target.value)} />
      <div className="grid gap-2 lg:grid-cols-2">
        {visible.map((e) => {
          const img = e.custom_image_url ?? e.image_urls[0]
          return (
            <Card key={e.id}>
              <div className="flex gap-3 items-center">
                {img ? <img src={img} alt="" className="w-16 h-16 object-contain rounded bg-white" /> : <div className="w-16 h-16 rounded bg-line flex items-center justify-center text-xs text-muted">kein Bild</div>}
                <div className="flex-1">
                  <p className="font-semibold">{e.name}</p>
                  <p className="text-xs text-muted">{e.custom_image_url ? 'Eigenes Bild' : e.image_urls.length ? 'Bild aus Datenbank' : e.image_optional ? 'Kein Bild nötig' : 'Bild fehlt'}{e.video_url ? ' · Video' : ''}</p>
                </div>
                <Button variant="ghost" className="text-sm px-3 py-1" onClick={() => { setOpen(open === e.id ? null : e.id); setVideo(e.video_url ?? '') }}>
                  {open === e.id ? 'Schließen' : 'Bearbeiten'}
                </Button>
              </div>
              {open === e.id && (
                <div className="mt-3">
                  <ol className="list-decimal pl-5 text-sm text-muted mb-3">{e.steps.map((s) => <li key={s}>{s}</li>)}</ol>
                  <div className="flex gap-2 items-center mb-3">
                    <FilePick onFile={(f) => upload(e.id, f)} label={busy ? 'Lädt …' : 'Eigenes Bild hochladen'} />
                    {e.custom_image_url && <button className="text-xs underline text-muted" onClick={() => save(e.id, { custom_image_url: null })}>Eigenes Bild entfernen</button>}
                  </div>
                  <SectionTitle>Video-Link (optional)</SectionTitle>
                  <div className="flex gap-2">
                    <input className={inputClass} placeholder="https://…" value={video} onChange={(ev) => setVideo(ev.target.value)} />
                    <Button onClick={() => save(e.id, { video_url: video.trim() || null })}>Speichern</Button>
                  </div>
                </div>
              )}
            </Card>
          )
        })}
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  )
}
