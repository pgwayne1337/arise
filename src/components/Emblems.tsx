// Eigene, schlichte Vektor-Symbole für Typen und Orden (keine geschützten Figuren)
const TYPE_PATHS: Record<string, string> = {
  // Flamme
  track_strength: 'M12 2c1 3.5 4.5 5.5 4.5 10a4.5 4.5 0 01-9 0c0-2 1-3.5 2-4.5.2 1.8 1 2.8 2 3.2C11 8.5 12 5.5 12 2z',
  // Blitz
  track_endurance: 'M13.5 2L5 13.5h6L10 22l9-12h-6.2z',
  // Welle / Psycho
  track_weightloss: 'M12 4a8 8 0 100 16 8 8 0 000-16zm0 3a5 5 0 110 10 5 5 0 010-10zm0 3a2 2 0 100 4 2 2 0 000-4z',
  // Mond
  combo_str_end: 'M15.5 3.5A8.5 8.5 0 1020.5 15 7 7 0 0115.5 3.5z',
  // Blatt
  combo_str_wt: 'M20 4C10 4 4 9 4 16c0 1.5.4 2.8 1 4 1.5-4 4.5-7.5 9-9.5-3.5 2.5-6 5.5-7 9 1 .3 2 .5 3 .5 7 0 10-7 10-16z',
  // Schneeflocke
  combo_end_wt: 'M11 2h2v4.3l2.6-1.5 1 1.7L13 8.7v2.6l2.3-1.3V6.5h2v2.3l3.7-2.1 1 1.7L18.3 10.5l2 1.2-1 1.7-2.3-1.3-2.3 1.3 2.3 1.3 2.3-1.3 1 1.7-2 1.2 3.7 2.1-1 1.7-3.7-2.1v2.3h-2v-3.5L13 14v2.6l3.6 2.2-1 1.7-2.6-1.5V22h-2v-3.3l-2.6 1.5-1-1.7L11 16.6V14l-2.3 1.3v3.5h-2v-2.3L3 18.6l-1-1.7 3.7-2.1-2-1.2 1-1.7 2.3 1.3L9.3 12 7 10.7l-2.3 1.3-1-1.7 2-1.2L2 7l1-1.7 3.7 2.1V5h2v3.5L11 9.8V7.2L7.4 5l1-1.7L11 4.8z',
  // Stern (Basis)
  base: 'M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.2l7.1-.6z',
}

export function TypeEmblem({ trackId, size = 24, color = 'currentColor' }: { trackId: string; size?: number; color?: string }) {
  const d = TYPE_PATHS[trackId] ?? TYPE_PATHS.base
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
