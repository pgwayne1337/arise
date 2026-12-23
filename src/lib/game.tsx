import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useAuth } from './auth'
import { todayLocal } from './date'
import { syncScale } from './scale'
import { supabase } from './supabase'
import type { AppConfig, DailyQuest, DailyStatus, Order, ThemeAsset, Track, TrackProgress, TrackTier } from './types'

export interface SyncResult { freezes_used: number; streak_lost: boolean }

interface GameCtx {
  ready: boolean
  config: AppConfig | null
  tracks: Track[]
  tiers: TrackTier[]
  progress: TrackProgress[]
  balance: number
  streak: number
  week: DailyStatus[]
  today: DailyStatus | null
  dailies: DailyQuest[]
  activeOrders: Order[]
  inventory: Record<string, number>
  assets: Record<string, string>
  /** Deckkraft (Prozent) je Hintergrund-Schlüssel */
  assetStrength: Record<string, number>
  lastSync: SyncResult | null
  clearSync: () => void
  refresh: () => Promise<void>
}

const Ctx = createContext<GameCtx | null>(null)

export function GameProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth()
  const [state, setState] = useState<Omit<GameCtx, 'refresh' | 'clearSync'>>({
    ready: false, config: null, tracks: [], tiers: [], progress: [], balance: 0, streak: 0,
    week: [], today: null, dailies: [], activeOrders: [], inventory: {}, assets: {}, assetStrength: {}, lastSync: null,
  })

  const load = useCallback(async (withSync: boolean) => {
    if (!profile) return
    let sync: SyncResult | null = null
    if (withSync && profile.role === 'player') {
      const { data } = await supabase.rpc('sync_days')
      sync = data as SyncResult
    }
    const uid = profile.id
    const since = new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10)
    const [cfg, tracks, tiers, prog, bal, streak, week, dailies, orders, inv, assets] = await Promise.all([
      supabase.from('app_config').select('*').single(),
      supabase.from('tracks').select('*').order('sort_order'),
      supabase.from('track_tiers').select('*').order('rank_order'),
      supabase.from('player_track_progress').select('*').eq('user_id', uid),
      supabase.from('points_balance').select('balance').eq('user_id', uid).maybeSingle(),
      supabase.rpc('current_streak', { p_user: uid }),
      supabase.from('daily_status').select('*').eq('user_id', uid).gte('date', since).order('date'),
      supabase.from('daily_quests').select('*').eq('active', true),
      supabase.from('orders').select('*').eq('user_id', uid).in('status', ['ordered', 'planned', 'cooking']).order('created_at', { ascending: false }),
      supabase.from('inventory').select('*').eq('user_id', uid),
      supabase.from('theme_assets').select('*').eq('theme_id', profile.active_theme_id),
    ])
    const weekRows = (week.data ?? []) as DailyStatus[]
    setState((s) => ({
      ready: true,
      config: (cfg.data as AppConfig) ?? null,
      tracks: (tracks.data ?? []) as Track[],
      tiers: (tiers.data ?? []) as TrackTier[],
      progress: (prog.data ?? []) as TrackProgress[],
      balance: (bal.data as { balance: number } | null)?.balance ?? 0,
      streak: (streak.data as number) ?? 0,
      week: weekRows,
      today: weekRows.find((r) => r.date === todayLocal()) ?? null,
      dailies: (dailies.data ?? []) as DailyQuest[],
      activeOrders: (orders.data ?? []) as Order[],
      inventory: Object.fromEntries(((inv.data ?? []) as { item_key: string; quantity: number }[]).map((r) => [r.item_key, r.quantity])),
      assets: Object.fromEntries(((assets.data ?? []) as ThemeAsset[]).map((a) => [a.asset_key, a.url])),
      assetStrength: Object.fromEntries(((assets.data ?? []) as ThemeAsset[]).map((a) => [a.asset_key, a.strength ?? 100])),
      lastSync: sync && (sync.freezes_used > 0 || sync.streak_lost) ? sync : s.lastSync,
    }))
  }, [profile])

  useEffect(() => {
    void load(true)
    // Tageswechsel und Rückkehr in die App: neu synchronisieren
    const onVisible = () => document.visibilityState === 'visible' && void load(true)
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [load])

  // Waage auch ohne Besuch von "Vital" abgleichen, Prüfungen brauchen den aktuellen Schnitt. Fehler zeigt "Vital".
  useEffect(() => {
    if (profile) void syncScale(profile.id).catch(() => undefined)
  }, [profile])

  // Bestellstatus live aktualisieren
  useEffect(() => {
    if (!profile) return
    const ch = supabase
      .channel('orders-player')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `user_id=eq.${profile.id}` }, () => void load(false))
      .subscribe()
    return () => void supabase.removeChannel(ch)
  }, [profile, load])

  const value: GameCtx = {
    ...state,
    refresh: () => load(false),
    clearSync: () => setState((s) => ({ ...s, lastSync: null })),
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useGame(): GameCtx {
  const v = useContext(Ctx)
  if (!v) throw new Error('useGame außerhalb von GameProvider')
  return v
}
