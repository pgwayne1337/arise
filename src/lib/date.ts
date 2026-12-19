// Alle Tagesgrenzen in Europe/Berlin (wie app_config.timezone)
const TZ = 'Europe/Berlin'

export function todayLocal(d = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: TZ }).format(d) // YYYY-MM-DD
}

export function addDays(date: string, days: number): string {
  const t = new Date(date + 'T12:00:00Z')
  t.setUTCDate(t.getUTCDate() + days)
  return t.toISOString().slice(0, 10)
}

/** Montag der Woche (ISO) für ein Datum */
export function mondayOf(date: string): string {
  const t = new Date(date + 'T12:00:00Z')
  const dow = (t.getUTCDay() + 6) % 7
  return addDays(date, -dow)
}

export function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = Math.max(0, Math.round(sec % 60))
  return `${m}:${s.toString().padStart(2, '0')}`
}

export const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
