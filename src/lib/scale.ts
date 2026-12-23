import { Capacitor } from '@capacitor/core'
import { Health } from 'capacitor-health'
import { addDays, todayLocal } from './date'
import { readDeviceSetting } from './deviceSetting'
import { supabase } from './supabase'
import { missingScaleDays, type StoredWeight } from './scaleDays'

/*
 * Waage über Health Connect (Android): Die App der Waage legt das Gewicht dort ab, Arise liest es.
 * Verbunden wird je Handy und Konto, damit ein Testlauf auf einem fremden Handy keine fremden Werte einträgt.
 */
export const scaleSupported = Capacitor.getPlatform() === 'android'
export const scaleKey = (userId: string) => `arise-scale-${userId}`
/** Health Connect gibt Apps ohne Zusatzrecht nur die letzten 30 Tage vor der Freigabe */
const DAYS_BACK = 29

// Android liefert ein Objekt, die Typen des Plugins sagen Liste
const granted = (permissions: unknown) =>
  (Array.isArray(permissions) ? permissions : [permissions]).some((p) => (p as Record<string, boolean> | null)?.READ_WEIGHT === true)

/** Fragt die Leseerlaubnis für das Gewicht an */
export async function connectScale(): Promise<'ok' | 'denied' | 'missing'> {
  if (!(await Health.isHealthAvailable()).available) return 'missing'
  const request = { permissions: ['READ_WEIGHT' as const] }
  if (granted((await Health.checkHealthPermissions(request)).permissions)) return 'ok'
  return granted((await Health.requestHealthPermissions(request)).permissions) ? 'ok' : 'denied'
}

export const openHealthConnect = () => Health.openHealthConnectSettings()
export const installHealthConnect = () => Health.showHealthConnectInPlayStore()

let running: Promise<number> | null = null

/** Übernimmt neue Messungen und gibt zurück, wie viele Tage dazukamen. Von Hand eingetragene Tage bleiben. */
export function syncScale(userId: string): Promise<number> {
  if (!scaleSupported || !readDeviceSetting(scaleKey(userId), () => false)) return Promise.resolve(0)
  running ??= pull(userId).finally(() => { running = null })
  return running
}

async function pull(userId: string): Promise<number> {
  if (!(await Health.isHealthAvailable()).available) throw new Error('Health Connect ist auf diesem Handy nicht verfügbar.')
  if (!granted((await Health.checkHealthPermissions({ permissions: ['READ_WEIGHT'] })).permissions)) throw new Error('Arise darf das Gewicht in Health Connect nicht mehr lesen.')
  const from = addDays(todayLocal(), -DAYS_BACK)
  const { records } = await Health.queryRecords({ dataType: 'weight', startDate: new Date(Date.now() - DAYS_BACK * 86_400_000).toISOString(), endDate: new Date().toISOString() })
  const { data, error } = await supabase.from('health_metrics').select('date, weight_kg, source').eq('user_id', userId).gte('date', from)
  if (error) throw error
  const rows = missingScaleDays(records, (data ?? []) as StoredWeight[])
  if (rows.length === 0) return 0
  const { error: saveError } = await supabase.from('health_metrics').upsert(
    rows.map((r) => ({ ...r, user_id: userId, source: 'scale', updated_at: new Date().toISOString() })),
    { onConflict: 'user_id,date' },
  )
  if (saveError) throw saveError
  return rows.length
}
