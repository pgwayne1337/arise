// XP-Kurve laut Konzept 3.6: XP für nächstes Level = floor(100 * Level^exponent)
export const DEFAULT_XP_EXPONENT = 1.4

export function xpForNextLevel(level: number, exponent = DEFAULT_XP_EXPONENT): number {
  return Math.floor(100 * Math.pow(level, exponent))
}

export interface LevelInfo {
  level: number
  xpIntoLevel: number
  xpForNext: number
  progress: number // 0..1
}

/** Leitet Level aus der Gesamt-XP eines Tracks ab (Level startet bei 1). */
export function levelFromXp(totalXp: number, exponent = DEFAULT_XP_EXPONENT): LevelInfo {
  let level = 1
  let remaining = Math.max(0, Math.floor(totalXp))
  for (;;) {
    const need = xpForNextLevel(level, exponent)
    if (remaining < need) {
      return { level, xpIntoLevel: remaining, xpForNext: need, progress: remaining / need }
    }
    remaining -= need
    level++
  }
}

/** Gesamt-XP, die nötig ist, um ein Level zu erreichen. */
export function totalXpForLevel(level: number, exponent = DEFAULT_XP_EXPONENT): number {
  let sum = 0
  for (let l = 1; l < level; l++) sum += xpForNextLevel(l, exponent)
  return sum
}

export type XpSplit = Record<string, number> // track_id -> Prozent (Summe 100)

/** Verteilt XP gemäß Split. Rundungsrest geht an den größten Anteil, Summe bleibt exakt. */
export function splitXp(totalXp: number, split: XpSplit): Record<string, number> {
  const entries = Object.entries(split).filter(([, pct]) => pct > 0)
  if (entries.length === 0) return {}
  const pctSum = entries.reduce((s, [, p]) => s + p, 0)
  const result: Record<string, number> = {}
  let assigned = 0
  for (const [track, pct] of entries) {
    const v = Math.floor((totalXp * pct) / pctSum)
    result[track] = v
    assigned += v
  }
  const largest = entries.reduce((a, b) => (b[1] > a[1] ? b : a))[0]
  result[largest] += totalXp - assigned
  return result
}
