export interface ColorTokens {
  bg: string
  surface: string
  primary: string
  accent: string
  text: string
  muted: string
  border: string
  onPrimary: string
}

export interface TrackSkin {
  label: string
  type?: string
  mode: 'light' | 'dark'
  colors: Partial<ColorTokens>
  vfx?: string
}

export interface ThemePack {
  id: string
  name: string
  mode: 'light' | 'dark'
  colors: ColorTokens
  radius: { card: string; button: string }
  fonts: { display: string; body: string; mono: string }
  /** Begriffe der Oberfläche, Schlüssel = abstrakte IDs */
  dict: Record<string, string>
  /** Anzeigenamen der Tracks */
  tracks: Record<string, { name: string; subtitle: string }>
  /** Track-Sub-Themes (Ebene 2) */
  trackSkins: Record<string, TrackSkin>
  /** Basis-Skin, solange kein Main-Track gewählt ist */
  baseLabel: string
  tierNames: Record<string, string>
}
