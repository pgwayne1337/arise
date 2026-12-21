import type { CSSProperties, ReactNode } from 'react'

/** Verlauf je Element: oben hell, unten satt */
const GRADIENT: Record<string, [string, string, string]> = {
  fire: ['#FFF7ED', '#FDBA74', '#EA580C'],
  electric: ['#FEFCE8', '#FDE047', '#CA8A04'],
  psychic: ['#FAF5FF', '#E9D5FF', '#9333EA'],
  grass: ['#F0FDF4', '#86EFAC', '#16A34A'],
  water: ['#ECFEFF', '#67E8F9', '#0284C7'],
  ice: ['#F0F9FF', '#BAE6FD', '#0EA5E9'],
  dark: ['#090D16', '#1E1B4B', '#0F172A'],
  fairy: ['#FDF2F8', '#FBCFE8', '#EC4899'],
  fighting: ['#FFF7ED', '#FED7AA', '#C2410C'],
  poison: ['#FAF5FF', '#D8B4FE', '#7E22CE'],
  flying: ['#F0F9FF', '#C7D2FE', '#6366F1'],
  steel: ['#F8FAFC', '#CBD5E1', '#64748B'],
  bug: ['#F7FEE7', '#BEF264', '#65A30D'],
  ground: ['#FEFCE8', '#FCD34D', '#A16207'],
  rock: ['#FAFAF9', '#D6D3D1', '#78716C'],
  ghost: ['#F5F3FF', '#C4B5FD', '#4C1D95'],
  dragon: ['#EEF2FF', '#A5B4FC', '#4338CA'],
  normal: ['#FAFAFA', '#E5E7EB', '#9CA3AF'],
}

type Kind = 'rise' | 'bubble' | 'float' | 'spark' | 'snow' | 'fall'
/** Partikelart und -farbe je Element */
const PARTICLES: Record<string, { kind: Kind; color: string }> = {
  fire: { kind: 'rise', color: '#FFEDD5' },
  electric: { kind: 'spark', color: '#FFFFFF' },
  psychic: { kind: 'float', color: '#F5D0FE' },
  grass: { kind: 'float', color: '#DCFCE7' },
  water: { kind: 'bubble', color: '#FFFFFF' },
  ice: { kind: 'snow', color: '#FFFFFF' },
  dark: { kind: 'float', color: '#A5B4FC' },
  fairy: { kind: 'float', color: '#FFFFFF' },
  fighting: { kind: 'rise', color: '#FFEDD5' },
  poison: { kind: 'bubble', color: '#F3E8FF' },
  flying: { kind: 'float', color: '#FFFFFF' },
  steel: { kind: 'spark', color: '#F1F5F9' },
  bug: { kind: 'float', color: '#ECFCCB' },
  ground: { kind: 'fall', color: '#FEF3C7' },
  rock: { kind: 'fall', color: '#F5F5F4' },
  ghost: { kind: 'float', color: '#DDD6FE' },
  dragon: { kind: 'rise', color: '#E0E7FF' },
  normal: { kind: 'float', color: '#FFFFFF' },
}

// Feste Positionen statt Zufall: ruhiges, gleichbleibendes Bild bei jedem Rendern
const SPOTS = [
  { x: 12, y: 78, d: 0, s: 6 }, { x: 28, y: 60, d: 1.6, s: 4 }, { x: 44, y: 85, d: 3.1, s: 5 }, { x: 58, y: 70, d: 0.8, s: 4 },
  { x: 72, y: 82, d: 2.4, s: 6 }, { x: 86, y: 64, d: 4.0, s: 4 }, { x: 20, y: 40, d: 5.2, s: 3 }, { x: 80, y: 36, d: 3.6, s: 3 },
]
const STARS = [{ x: 18, y: 22, d: 0 }, { x: 78, y: 16, d: 0.7 }, { x: 88, y: 52, d: 1.3 }, { x: 10, y: 58, d: 1.9 }, { x: 52, y: 10, d: 2.5 }]

export type Element = keyof typeof GRADIENT | 'neutral'

/** Element-Hintergrund für Pokémon: Verlauf, Lichtfleck, Strahlen, Partikel, optional Shiny-Glitzer und Plattform */
export function TypeBackground({ element, isShiny = false, showPlatform = true, calm = false, media, className = '', style, children }: {
  element: string | null | undefined; isShiny?: boolean; showPlatform?: boolean
  /** Ruhige Vollbild-Variante: sanfterer Verlauf, weniger und langsamere Partikel, Licht von oben */
  calm?: boolean
  /** Bild/GIF/Video als unterste Ebene; der Element-Verlauf liegt dann als leichter Farbfilter darüber */
  media?: ReactNode
  className?: string; style?: CSSProperties; children?: ReactNode
}) {
  const el = element && GRADIENT[element] ? element : 'normal'
  const [top, mid, bottom] = GRADIENT[el]
  const p = PARTICLES[el]
  const dark = el === 'dark'
  const spots = calm ? SPOTS.slice(0, 6) : SPOTS
  const gradient = calm
    ? `linear-gradient(180deg, ${top} 0%, ${top} 25%, ${mid} 70%, color-mix(in srgb, ${mid} 55%, ${bottom}) 100%)`
    : `linear-gradient(180deg, ${top} 0%, ${mid} 55%, ${bottom} 100%)`
  return (
    <div className={`relative overflow-hidden isolate ${calm ? 'tb-calm' : ''} ${className}`}
      style={{ background: gradient, ...style }}>
      {media && (
        <>
          <div className="absolute inset-0 pointer-events-none">{media}</div>
          {/* Farbfilter im Element, damit Bild und Effekte zusammenpassen */}
          <div className="absolute inset-0 pointer-events-none" style={{ background: gradient, opacity: dark ? 0.4 : 0.3 }} />
        </>
      )}
      {/* Lichtfleck im oberen Drittel */}
      <div className="absolute inset-0 pointer-events-none"
        style={{ background: calm
          ? `radial-gradient(ellipse 90% 40% at 50% 0%, rgba(255,255,255,${dark ? 0.12 : 0.6}) 0%, rgba(255,255,255,0) 75%)`
          : `radial-gradient(ellipse 60% 45% at 50% 32%, rgba(255,255,255,${dark ? 0.18 : 0.75}) 0%, rgba(255,255,255,0) 70%)` }} />
      {/* Ruhige Variante: heller Boden-Schimmer am unteren Rand */}
      {calm && (
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: `radial-gradient(ellipse 120% 22% at 50% 100%, rgba(255,255,255,${dark ? 0.08 : 0.3}) 0%, rgba(255,255,255,0) 70%)` }} />
      )}
      {/* Langsam drehende Strahlen */}
      <div className="tb-rays absolute pointer-events-none" aria-hidden
        style={{ left: '-50%', top: calm ? '-100%' : '-70%', width: '200%', height: '200%', opacity: calm ? (dark ? 0.06 : 0.1) : dark ? 0.12 : 0.2,
          background: 'repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,255,255,0.9) 0deg 6deg, rgba(255,255,255,0) 6deg 30deg)',
          maskImage: 'radial-gradient(circle at 50% 50%, black 0%, transparent 45%)', WebkitMaskImage: 'radial-gradient(circle at 50% 50%, black 0%, transparent 45%)' }} />
      {/* Bokeh */}
      <div className="absolute pointer-events-none rounded-full" style={{ left: '8%', top: '12%', width: '22%', aspectRatio: '1', background: 'rgba(255,255,255,0.2)', filter: 'blur(6px)' }} />
      <div className="absolute pointer-events-none rounded-full" style={{ right: '6%', top: '30%', width: '16%', aspectRatio: '1', background: 'rgba(255,255,255,0.16)', filter: 'blur(5px)' }} />
      {/* Element-Partikel */}
      {spots.map((s, i) => (
        <span key={i} aria-hidden className={`tb-p tb-${p.kind} absolute pointer-events-none rounded-full`}
          style={{
            left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, animationDelay: `${s.d}s`,
            ...(p.kind === 'bubble'
              ? { border: `1.5px solid ${p.color}`, background: 'rgba(255,255,255,0.15)', width: s.s + 4, height: s.s + 4 }
              : { background: p.color, boxShadow: `0 0 ${s.s + 2}px ${p.color}` }),
          }} />
      ))}
      {/* Shiny-Glitzer */}
      {isShiny && STARS.map((s, i) => (
        <span key={`s${i}`} aria-hidden className="tb-twinkle absolute pointer-events-none"
          style={{ left: `${s.x}%`, top: `${s.y}%`, width: 14, height: 14, animationDelay: `${s.d}s`,
            background: i % 2 ? '#FFFFFF' : '#FDE047', clipPath: 'polygon(50% 0, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0 50%, 39% 39%)' }} />
      ))}
      {/* Plattform unter dem Pokémon */}
      {showPlatform && (
        <div className="absolute pointer-events-none left-1/2 -translate-x-1/2" aria-hidden
          style={{ bottom: '8%', width: '68%', height: '16%', borderRadius: '50%',
            background: 'radial-gradient(ellipse at 50% 45%, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.25) 45%, rgba(0,0,0,0.22) 70%, rgba(0,0,0,0) 72%)' }} />
      )}
      <div className="relative z-10 w-full h-full">{children}</div>
    </div>
  )
}
