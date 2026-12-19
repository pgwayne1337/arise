import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react'
import { cleanSport } from './clean'
import { trainerEdition } from './trainer'
import type { ColorTokens, ThemePack } from './types'

export const THEMES: Record<string, ThemePack> = {
  [trainerEdition.id]: trainerEdition,
  [cleanSport.id]: cleanSport,
}

interface ThemeCtx {
  theme: ThemePack
  colors: ColorTokens
  mode: 'light' | 'dark'
  skinLabel: string
  t: (key: string) => string
  trackName: (trackId: string) => string
  trackSubtitle: (trackId: string) => string
  trackColor: (trackId: string) => string
}

const Ctx = createContext<ThemeCtx | null>(null)

/** Zweistufige Auflösung: Basis-Theme + Sub-Theme des Main-Tracks (Deep-Merge der Farb-Tokens) */
export function ThemeProvider(props: { themeId: string; primaryTrackId: string | null; skinEnabled: boolean; children: ReactNode }) {
  const theme = THEMES[props.themeId] ?? trainerEdition
  const skin = props.skinEnabled && props.primaryTrackId ? theme.trackSkins[props.primaryTrackId] : undefined
  const colors = useMemo(() => ({ ...theme.colors, ...(skin?.colors ?? {}) }), [theme, skin])
  const mode = skin?.mode ?? theme.mode

  useEffect(() => {
    const root = document.documentElement
    const map: Record<string, string> = {
      '--t-bg': colors.bg,
      '--t-surface': colors.surface,
      '--t-primary': colors.primary,
      '--t-accent': colors.accent,
      '--t-text': colors.text,
      '--t-muted': colors.muted,
      '--t-border': colors.border,
      '--t-on-primary': colors.onPrimary,
      '--t-radius-card': theme.radius.card,
      '--t-radius-button': theme.radius.button,
      '--t-font-display': theme.fonts.display,
      '--t-font-body': theme.fonts.body,
      '--t-font-mono': theme.fonts.mono,
    }
    for (const [k, v] of Object.entries(map)) root.style.setProperty(k, v)
    root.dataset.mode = mode
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colors.bg)
  }, [colors, theme, mode])

  const value = useMemo<ThemeCtx>(
    () => ({
      theme,
      colors,
      mode,
      skinLabel: skin?.label ?? theme.baseLabel,
      t: (key) => theme.dict[key] ?? key,
      trackName: (id) => theme.tracks[id]?.name ?? id,
      trackSubtitle: (id) => theme.tracks[id]?.subtitle ?? '',
      trackColor: (id) => theme.trackSkins[id]?.colors.primary ?? theme.colors.primary,
    }),
    [theme, colors, mode, skin],
  )
  return <Ctx.Provider value={value}>{props.children}</Ctx.Provider>
}

export function useTheme(): ThemeCtx {
  const v = useContext(Ctx)
  if (!v) throw new Error('useTheme außerhalb von ThemeProvider')
  return v
}
