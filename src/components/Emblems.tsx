import { TRACK_ELEMENT } from '../pokemon/meta'

// Eigene, schlichte Vektor-Symbole für Typen und Orden (keine geschützten Figuren)
const TYPE_PATHS: Record<string, string> = {
  // Flamme
  fire: 'M12 2c1 3.5 4.5 5.5 4.5 10a4.5 4.5 0 01-9 0c0-2 1-3.5 2-4.5.2 1.8 1 2.8 2 3.2C11 8.5 12 5.5 12 2z',
  // Blitz
  electric: 'M13.5 2L5 13.5h6L10 22l9-12h-6.2z',
  // Welle / Psycho
  psychic: 'M12 4a8 8 0 100 16 8 8 0 000-16zm0 3a5 5 0 110 10 5 5 0 010-10zm0 3a2 2 0 100 4 2 2 0 000-4z',
  // Mond
  dark: 'M15.5 3.5A8.5 8.5 0 1020.5 15 7 7 0 0115.5 3.5z',
  // Blatt
  grass: 'M20 4C10 4 4 9 4 16c0 1.5.4 2.8 1 4 1.5-4 4.5-7.5 9-9.5-3.5 2.5-6 5.5-7 9 1 .3 2 .5 3 .5 7 0 10-7 10-16z',
  // Schneeflocke
  ice: 'M11 2h2v4.3l2.6-1.5 1 1.7L13 8.7v2.6l2.3-1.3V6.5h2v2.3l3.7-2.1 1 1.7L18.3 10.5l2 1.2-1 1.7-2.3-1.3-2.3 1.3 2.3 1.3 2.3-1.3 1 1.7-2 1.2 3.7 2.1-1 1.7-3.7-2.1v2.3h-2v-3.5L13 14v2.6l3.6 2.2-1 1.7-2.6-1.5V22h-2v-3.3l-2.6 1.5-1-1.7L11 16.6V14l-2.3 1.3v3.5h-2v-2.3L3 18.6l-1-1.7 3.7-2.1-2-1.2 1-1.7 2.3 1.3L9.3 12 7 10.7l-2.3 1.3-1-1.7 2-1.2L2 7l1-1.7 3.7 2.1V5h2v3.5L11 9.8V7.2L7.4 5l1-1.7L11 4.8z',
  // Tropfen
  water: 'M12 2c3.5 5 6.5 8.5 6.5 12.5a6.5 6.5 0 01-13 0C5.5 10.5 8.5 7 12 2z',
  // Vierstrahliger Stern
  fairy: 'M12 2c.8 5.6 3.4 8.2 10 10-6.6 1.8-9.2 4.4-10 10-.8-5.6-3.4-8.2-10-10 6.6-1.8 9.2-4.4 10-10z',
  // Faust
  fighting: 'M5 9a2 2 0 014 0V7a2 2 0 014 0v0a2 2 0 014 0v1a2 2 0 013 2v5a6 6 0 01-6 6h-4a6 6 0 01-5-6z',
  // Berge
  ground: 'M2 20L9 7l4 7 2.5-4L22 20z',
  // Sechskant-Mutter
  steel: 'M12 2l8.7 5v10L12 22l-8.7-5V7zm0 6a4 4 0 100 8 4 4 0 000-8z',
  // Kralle
  dragon: 'M4 3c1 6 2 11 5 17 0-6 0-11-1-17zm7 0c0 6 0 12 1 18 2-6 2-12 1-18zm7 0c0 6-1 11-3 17 4-5 5-11 5-17z',
  // Flügel
  flying: 'M2 6c8-3 15-2 20 3-3 0-5 .5-6 1.5 1.5 0 3 .3 4 1-3 .3-5 1-6 2.2 1 0 2 .2 3 .8C12 15.5 5 14 2 6z',
  // Blasen
  poison: 'M9 7a6 6 0 100 12A6 6 0 009 7zm9-4a3.5 3.5 0 100 7 3.5 3.5 0 000-7zm0 11a2.5 2.5 0 100 5 2.5 2.5 0 000-5z',
  // Kristall
  rock: 'M8 3h8l5 6-9 12L3 9z',
  // Käfer
  bug: 'M12 3a3 3 0 013 3h-6a3 3 0 013-3zM5 8h6.300v13C7 20.5 5 17 5 13zm7.7 0H19v5c0 4-2 7.5-6.3 8z',
  // Geist
  ghost: 'M12 2a8 8 0 018 8v12l-3-2.500L14.5 22 12 19.5 9.5 22 7 19.5 4 22V10a8 8 0 018-8zM9 9a1.5 1.5 0 100 3 1.5 1.5 0 000-3zm6 0a1.5 1.5 0 100 3 1.5 1.5 0 000-3z',
  // Ring
  normal: 'M12 3a9 9 0 100 18 9 9 0 000-18zm0 4a5 5 0 110 10 5 5 0 010-10z',
  // Stern (Basis)
  base: 'M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.2l7.1-.6z',
}

export function TypeEmblem({ trackId, size = 24, color = 'currentColor' }: { trackId: string; size?: number; color?: string }) {
  const d = TYPE_PATHS[TRACK_ELEMENT[trackId]] ?? TYPE_PATHS.base
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden fill={color} fillRule="evenodd">
      <path d={d} />
    </svg>
  )
}

const TIER_COLORS: Record<string, [string, string]> = {
  E: ['#B45309', '#F59E0B'],
  D: ['#64748B', '#CBD5E1'],
  C: ['#A16207', '#FACC15'],
  B: ['#0E7490', '#67E8F9'],
  A: ['#6D28D9', '#C4B5FD'],
  S: ['#BE123C', '#FDA4AF'],
}

/** Sechseckiger Orden mit Rangbuchstabe */
export function TierBadge({ tier, earned, size = 36 }: { tier: string; earned: boolean; size?: number }) {
  const [dark, light] = TIER_COLORS[tier] ?? ['#94A3B8', '#E2E8F0']
  const id = `tb-${tier}-${earned ? 1 : 0}`
  return (
    <svg viewBox="0 0 40 44" width={size} height={size * 1.1} aria-label={`Orden ${tier}${earned ? '' : ' (offen)'}`}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={earned ? light : '#E2E8F0'} />
          <stop offset="1" stopColor={earned ? dark : '#94A3B8'} />
        </linearGradient>
      </defs>
      <polygon points="20,2 37,12 37,32 20,42 3,32 3,12" fill={`url(#${id})`} stroke={earned ? dark : '#94A3B8'} strokeWidth="2" opacity={earned ? 1 : 0.5} />
      <polygon points="20,8 32,15 32,29 20,36 8,29 8,15" fill="none" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="1.5" />
      <text x="20" y="27.5" textAnchor="middle" fontSize="14" fontWeight="800" fill="#FFFFFF" fontFamily="system-ui, sans-serif">{tier}</text>
    </svg>
  )
}
