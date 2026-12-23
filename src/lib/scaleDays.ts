import { todayLocal } from './date'

export interface ScaleRecord { startDate: string; value: number }
export interface StoredWeight { date: string; weight_kg: number | null; source: string }

/**
 * Erste Messung je Tag, sofern der Tag noch kein Gewicht hat.
 * Ein einmal gespeicherter Tag bleibt, damit eine zweite Messung am Abend den Schnitt nicht verschiebt.
 */
export function missingScaleDays(records: ScaleRecord[], stored: StoredWeight[]): { date: string; weight_kg: number }[] {
  const done = new Set(stored.filter((s) => s.weight_kg != null).map((s) => s.date))
  const byDay = new Map<string, number>()
  for (const r of [...records].sort((a, b) => Date.parse(a.startDate) - Date.parse(b.startDate))) {
    const date = todayLocal(new Date(r.startDate))
    if (done.has(date) || byDay.has(date) || !(r.value >= 30 && r.value <= 300)) continue
    byDay.set(date, Math.round(r.value * 10) / 10)
  }
  return [...byDay].map(([date, weight_kg]) => ({ date, weight_kg }))
}
