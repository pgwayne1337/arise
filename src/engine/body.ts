// Körper- und Gewichtslogik (Konzept 3.3 und 5.1)
export const TIER_CODES = ['E', 'D', 'C', 'B', 'A', 'S'] as const
export type TierCode = (typeof TIER_CODES)[number]

/** Lineare Gewichtsetappen: Ziel(i) = W_start − (i/5)·(W_start − Ziel), gerundet auf 0,1 kg. */
export function weightTierTargets(startKg: number, targetKg: number): Record<TierCode, number> {
  const out = {} as Record<TierCode, number>
  TIER_CODES.forEach((code, i) => {
    const v = startKg - (i / 5) * (startKg - targetKg)
    out[code] = Math.round(v * 10) / 10
  })
  return out
}

/** Geglätteter Durchschnitt der letzten 7 Kalendertage (nur Tage mit Messung). */
export function sevenDayAverage(entries: { date: string; weight_kg: number }[], today: string): number | null {
  const end = new Date(today + 'T00:00:00Z').getTime()
  const start = end - 6 * 86400000
  const vals = entries
    .filter((e) => {
      const t = new Date(e.date + 'T00:00:00Z').getTime()
      return t >= start && t <= end
    })
    .map((e) => e.weight_kg)
  if (vals.length === 0) return null
  return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10
}

export type Sex = 'female' | 'male'

/** Mifflin-St-Jeor-Grundumsatz in kcal/Tag. */
export function bmrMifflin(weightKg: number, heightCm: number, ageYears: number, sex: Sex): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * ageYears
  return Math.round(sex === 'male' ? base + 5 : base - 161)
}

export function ageFromBirthDate(birth: string, today: string): number {
  const b = new Date(birth + 'T00:00:00Z')
  const t = new Date(today + 'T00:00:00Z')
  let age = t.getUTCFullYear() - b.getUTCFullYear()
  const m = t.getUTCMonth() - b.getUTCMonth()
  if (m < 0 || (m === 0 && t.getUTCDate() < b.getUTCDate())) age--
  return age
}
