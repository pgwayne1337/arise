import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useDeviceSetting } from '../lib/deviceSetting'
import { useGame } from '../lib/game'
import { TypeBackground } from '../pokemon/TypeBackground'

export const BACKDROP_MAX = 100
export const BACKDROP_MIN = 20
export const BACKDROP_DEFAULT = 100

/** Heller (bzw. bei dunklem Theme dunkler) Rand um Schrift, damit sie auf jedem Bild lesbar ist */
export function haloShadow(c: string): string {
  return [`0 0 2px ${c}`, `0 0 4px ${c}`, `0 0 6px ${c}`, `1.5px 0 0 ${c}`, `-1.5px 0 0 ${c}`, `0 1.5px 0 ${c}`, `0 -1.5px 0 ${c}`,
    `1px 1px 1px ${c}`, `-1px -1px 1px ${c}`, `1px -1px 1px ${c}`, `-1px 1px 1px ${c}`].join(', ')
}

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
}

/** Geräte-Einstellung "Bewegter Hintergrund" (Standard aus, wenn das Gerät reduzierte Bewegung wünscht) */
export function useBackdropSetting(): [boolean, (on: boolean) => void] {
  return useDeviceSetting('arise.backdrop', () => !reducedMotion())
}

export function isVideo(url: string): boolean {
  return /\.(mp4|webm|mov)(\?|$)/i.test(url)
}

export function clampStrength(n: number): number {
  return Math.min(BACKDROP_MAX, Math.max(BACKDROP_MIN, Math.round(n)))
}

/** Bild oder Video über der Theme-Hintergrundfarbe */
export function BackdropMedia({ url, strength, className = '' }: { url: string; strength: number; className?: string }) {
  const style = { opacity: clampStrength(strength) / 100, willChange: 'transform' }
  const cls = `w-full h-full object-cover ${className}`
  return isVideo(url)
    ? <video src={url} autoPlay muted loop playsInline className={cls} style={style} />
    : <img src={url} alt="" className={cls} style={style} />
}

/**
 * Bewegter Hintergrund passend zum Element des Hauptfokus: Element-Effekte (TypeBackground), optional über einem hochgeladenen Bild/GIF/Video.
 * Lesbarkeit (index.css, html[data-backdrop]): Karten und Tab-Leiste bleiben deckend, Text außerhalb
 * von Boxen bekommt einen Rand in Hintergrundfarbe, randlose Buttons eine Füllung, graue Texte werden dunkler.
 */
export function Backdrop() {
  const { profile } = useAuth()
  const { assets, assetStrength, tracks } = useGame()
  const { pathname } = useLocation()
  const [enabled] = useBackdropSetting()

  const track = profile?.dynamic_track_skin_enabled ? profile.primary_track_id : null
  const key = track && assets[`bg_${track}`] ? `bg_${track}` : 'bg_base'
  // Ruhiger Element-Hintergrund (CSS); ein hochgeladenes Bild/GIF/Video liegt unter den Effekten
  const url = assets[key]
  const element = (track && tracks.find((tr) => tr.id === track)?.element) || 'normal'
  const active = Boolean(enabled && !pathname.startsWith('/admin'))

  useEffect(() => {
    const root = document.documentElement
    if (active) root.dataset.backdrop = '1'
    else delete root.dataset.backdrop
    return () => void delete root.dataset.backdrop
  }, [active])

  if (!active) return null
  return (
    <div aria-hidden className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
      <TypeBackground element={element} calm showPlatform={false} className="w-full h-full"
        media={url ? <BackdropMedia key={url} url={url} strength={assetStrength[key] ?? BACKDROP_DEFAULT} /> : undefined} />
    </div>
  )
}
