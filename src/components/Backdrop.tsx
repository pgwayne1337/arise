import { useEffect, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useGame } from '../lib/game'

export const BACKDROP_MAX = 100
export const BACKDROP_MIN = 20
export const BACKDROP_DEFAULT = 100

/** Heller (bzw. bei dunklem Theme dunkler) Rand um Schrift, damit sie auf jedem Bild lesbar ist */
export function haloShadow(c: string): string {
  return [`0 0 2px ${c}`, `0 0 4px ${c}`, `0 0 6px ${c}`, `1.5px 0 0 ${c}`, `-1.5px 0 0 ${c}`, `0 1.5px 0 ${c}`, `0 -1.5px 0 ${c}`,
    `1px 1px 1px ${c}`, `-1px -1px 1px ${c}`, `1px -1px 1px ${c}`, `-1px 1px 1px ${c}`].join(', ')
}

const KEY = 'arise.backdrop'
const EVENT = 'arise-backdrop'

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

function readEnabled(): boolean {
  const v = localStorage.getItem(KEY)
  if (v === 'on') return true
  if (v === 'off') return false
  return !reducedMotion()
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb)
  window.addEventListener('storage', cb)
  return () => {
    window.removeEventListener(EVENT, cb)
    window.removeEventListener('storage', cb)
  }
}

/** Geräte-Einstellung "Bewegter Hintergrund" (nur auf diesem Gerät gespeichert) */
export function useBackdropSetting(): [boolean, (on: boolean) => void] {
  const enabled = useSyncExternalStore(subscribe, readEnabled, () => true)
  const set = (on: boolean) => {
    localStorage.setItem(KEY, on ? 'on' : 'off')
    window.dispatchEvent(new Event(EVENT))
  }
  return [enabled, set]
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
 * Bewegter Hintergrund passend zum Element des Hauptfokus.
 * Lesbarkeit (index.css, html[data-backdrop]): Karten und Tab-Leiste bleiben deckend, Text außerhalb
 * von Boxen bekommt einen Rand in Hintergrundfarbe, randlose Buttons eine Füllung, graue Texte werden dunkler.
 */
export function Backdrop() {
  const { profile } = useAuth()
  const { assets, assetStrength } = useGame()
  const { pathname } = useLocation()
  const [enabled] = useBackdropSetting()

  const track = profile?.dynamic_track_skin_enabled ? profile.primary_track_id : null
  const key = track && assets[`bg_${track}`] ? `bg_${track}` : 'bg_base'
  const url = assets[key]
  const active = Boolean(enabled && url && !pathname.startsWith('/admin'))

  useEffect(() => {
    const root = document.documentElement
    if (active) root.dataset.backdrop = '1'
    else delete root.dataset.backdrop
    return () => void delete root.dataset.backdrop
  }, [active])

  if (!active || !url) return null
  return (
    <div aria-hidden className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
      <BackdropMedia key={url} url={url} strength={assetStrength[key] ?? BACKDROP_DEFAULT} />
    </div>
  )
}
