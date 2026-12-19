// Streak-Multiplikator laut Konzept 3.5
export interface StreakTier {
  minDays: number
  multiplier: number
}

export const DEFAULT_STREAK_TIERS: StreakTier[] = [
  { minDays: 0, multiplier: 1.0 },
  { minDays: 3, multiplier: 1.1 },
  { minDays: 7, multiplier: 1.25 },
  { minDays: 14, multiplier: 1.5 },
  { minDays: 30, multiplier: 1.75 },
]

export function streakMultiplier(streakDays: number, tiers = DEFAULT_STREAK_TIERS): number {
  let m = 1
  for (const t of [...tiers].sort((a, b) => a.minDays - b.minDays)) {
    if (streakDays >= t.minDays) m = t.multiplier
  }
  return m
}

export const DEFAULT_MULTIPLIER_CAP = 2.5

/** Multipliziert alle Boni und deckelt das Ergebnis. */
export function combinedMultiplier(factors: number[], cap = DEFAULT_MULTIPLIER_CAP): number {
  const product = factors.reduce((p, f) => p * f, 1)
  return Math.min(product, cap)
}

export function awardPoints(basePoints: number, factors: number[], cap = DEFAULT_MULTIPLIER_CAP): number {
  return Math.round(basePoints * combinedMultiplier(factors, cap))
}

export type DayState = 'done' | 'freeze' | 'paused' | 'missed' | 'open'

/** Nächste Tageszahl der Serie nach einem abgeschlossenen Tag. */
export function nextStreak(prev: number, state: Exclude<DayState, 'open'>): number {
  switch (state) {
    case 'done':
      return prev + 1
    case 'freeze':
    case 'paused':
      return prev
    case 'missed':
      return 0
  }
}
