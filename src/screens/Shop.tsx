import { useCallback, useEffect, useState } from 'react'
import { Button, Card, ErrorText, Modal, SectionTitle } from '../components/ui'
import { itemPrice } from '../engine/pricing'
import { useAuth } from '../lib/auth'
import { errorMessage } from '../lib/errors'
import { useGame } from '../lib/game'
import { supabase } from '../lib/supabase'
import { MealWishes } from '../components/MealWishes'
import type { Order, ShopItem } from '../lib/types'
import { useTheme } from '../theme/ThemeProvider'

const STATUS: Record<string, string> = { ordered: 'Bestellt', planned: 'Eingeplant', cooking: 'Wird gekocht', completed: 'Fertig', cancelled: 'Storniert' }
const FILTERS = [
  { key: 'meal', label: 'Gerichte' },
  { key: 'reward', label: 'Gutscheine' },
  { key: 'system_item', label: 'Items' },
] as const

export function Shop() {
  const { profile } = useAuth()
  const game = useGame()
  const { t } = useTheme()
  const [items, setItems] = useState<ShopItem[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [loggedOrders, setLoggedOrders] = useState<Set<string>>(new Set())
  const [filter, setFilter] = useState<ShopItem['type']>('meal')
  const [buy, setBuy] = useState<ShopItem | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  const pricing = game.config
    ? { kcalFactor: Number(game.config.kcal_factor), timeFactor: Number(game.config.time_factor), roundingStep: game.config.price_rounding_step }
    : undefined

  const load = useCallback(async () => {
    if (!profile) return
    const [it, ord, logs] = await Promise.all([
      supabase.from('shop_items').select('*').eq('active', true).order('sort_order'),
      supabase.from('orders').select('*').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(20),
      supabase.from('calorie_logs').select('order_id').eq('user_id', profile.id).not('order_id', 'is', null),
    ])
    setItems((it.data ?? []) as ShopItem[])
    setOrders((ord.data ?? []) as Order[])
    setLoggedOrders(new Set(((logs.data ?? []) as { order_id: string }[]).map((r) => r.order_id)))
  }, [profile])

  useEffect(() => void load(), [load, game.activeOrders])

  async function confirmBuy() {
    if (!buy) return
    setError('')
    const { error } = await supabase.rpc('place_order', { p_item_id: buy.id, p_note: note || null })
    if (error) return setError(errorMessage(error))
    setBuy(null)
    setNote('')
    await game.refresh()
    await load()
  }

  async function cancel(o: Order) {
    const { error } = await supabase.rpc('set_order_status', { p_order_id: o.id, p_status: 'cancelled' })
    if (error) return setError(errorMessage(error))
    await game.refresh()
    await load()
  }

  async function logCalories(o: Order) {
    const { error } = await supabase.rpc('log_order_calories', { p_order_id: o.id })
    if (error) return setError(errorMessage(error))
    await load()
  }

  const visible = items.filter((i) => i.type === filter)

  return (
    <div>
      <div className="flex justify-between items-end mb-3">
        <h1 className="font-display text-2xl font-black">{t('shop')}</h1>
        <p className="font-display text-xl font-bold tabular">{game.balance} {t('currency_short')}</p>
      </div>
      <div className="flex gap-2 mb-3">
        {FILTERS.map((f) => (
          <button key={f.key} onClick={() => setFilter(f.key)}
            className={`px-3 py-1.5 rounded-full text-sm border ${filter === f.key ? 'bg-primary text-on-primary border-primary' : 'border-line'}`}>
            {f.label}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted mb-2">{t('inventory')}: {game.inventory.streak_freeze ?? 0}× {t('streak_freeze')}</p>

      <div className="grid grid-cols-1 gap-3">
        {visible.map((item) => {
          const price = itemPrice(item, pricing)
          return (
            <Card key={item.id} className="flex gap-3">
              {item.image_url && <img src={item.image_url} alt="" className="w-20 h-20 object-cover rounded-lg" />}
              <div className="flex-1">
                <p className="font-semibold">{item.title}</p>
                {item.description && <p className="text-xs text-muted">{item.description}</p>}
                {item.type === 'meal' && <p className="text-xs text-muted mt-1">~{item.calories} kcal · {item.prep_time_min} Min.</p>}
                <div className="flex justify-between items-center mt-2">
                  <span className="font-display font-bold tabular">{price} {t('currency_short')}</span>
                  <Button className="text-sm px-3 py-1.5" disabled={game.balance < price} onClick={() => setBuy(item)}>
                    {game.balance < price ? `${price - game.balance} fehlen` : 'Kaufen'}
                  </Button>
                </div>
              </div>
            </Card>
          )
        })}
        {visible.length === 0 && <p className="text-muted">Noch nichts im Angebot.</p>}
      </div>

      {filter === 'meal' && <MealWishes />}

      <SectionTitle>Meine Bestellungen</SectionTitle>
      {orders.filter((o) => o.title_snapshot && items.find((i) => i.id === o.item_id)?.type !== 'system_item').map((o) => (
        <Card key={o.id} className="mb-2">
          <div className="flex justify-between">
            <span className="font-semibold">{o.title_snapshot}</span>
            <span className={o.status === 'completed' ? 'text-primary font-semibold' : 'text-muted'}>{STATUS[o.status]}</span>
          </div>
          <div className="flex gap-2 mt-2">
            {o.status === 'ordered' && <Button variant="ghost" className="text-xs px-3 py-1" onClick={() => cancel(o)}>Stornieren</Button>}
            {o.status === 'completed' && o.kcal_snapshot != null && !loggedOrders.has(o.id) && (
              <Button variant="ghost" className="text-xs px-3 py-1" onClick={() => logCalories(o)}>Ins Kalorientagebuch ({o.kcal_snapshot} kcal)</Button>
            )}
          </div>
        </Card>
      ))}
      <ErrorText>{error}</ErrorText>

      <Modal open={Boolean(buy)} title={buy?.title ?? ''} onClose={() => setBuy(null)}>
        <p>Für {buy ? itemPrice(buy, pricing) : 0} {t('currency_short')} kaufen?</p>
        {buy?.type !== 'system_item' && (
          <input className="w-full mt-3 rounded-lg border border-line bg-surface px-3 py-2" placeholder="Wunsch oder Notiz (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
        )}
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2 mt-4">
          <Button variant="ghost" className="flex-1" onClick={() => setBuy(null)}>Abbrechen</Button>
          <Button className="flex-1" onClick={confirmBuy}>Kaufen</Button>
        </div>
      </Modal>
    </div>
  )
}
