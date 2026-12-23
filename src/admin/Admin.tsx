import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button, Card, ErrorText, Field, Modal, SectionTitle, inputClass } from '../components/ui'
import { autoPrice } from '../engine/pricing'
import { TrainingAdmin } from './Trainings'
import { useAuth } from '../lib/auth'
import { todayLocal } from '../lib/date'
import { errorMessage } from '../lib/errors'
import { useGame } from '../lib/game'
import { youtubeId } from '../lib/youtube'
import { supabase } from '../lib/supabase'
import { useTheme } from '../theme/ThemeProvider'
import type { MealWish, Order, OrderStatus, Profile, ShopItem } from '../lib/types'
import { PokedexAdmin } from './PokedexAdmin'
import { ExerciseAdmin, FilePick, ThemeImages, uploadImage } from './Media'

const STATUS_LABEL: Record<OrderStatus, string> = { ordered: 'Bestellt', planned: 'Eingeplant', cooking: 'Kocht', completed: 'Fertig', cancelled: 'Storniert' }
const NEXT: Partial<Record<OrderStatus, OrderStatus>> = { ordered: 'planned', planned: 'cooking', cooking: 'completed' }
const TABS = ['Bestellungen', 'Shop', 'Spielerin', 'Trainings', 'Quest senden', 'Bilder', 'Übungen', 'Pokédex'] as const

export function Admin() {
  // Reiter steht in der Adresse, damit man aus der Trainings-Vorschau dorthin zurückkommt
  const [params, setParams] = useSearchParams()
  const tab = TABS.find((x) => x === params.get('tab')) ?? 'Bestellungen'
  const setTab = (x: (typeof TABS)[number]) => setParams({ tab: x }, { replace: true })
  const [player, setPlayer] = useState<Profile | null>(null)
  const [wishes, setWishes] = useState<MealWish[]>([])

  const loadWishes = useCallback(async () => {
    const { data } = await supabase.from('meal_wishes').select('*').eq('status', 'open').order('created_at')
    setWishes((data ?? []) as MealWish[])
  }, [])
  useEffect(() => {
    void loadWishes()
    const ch = supabase.channel('wishes-admin').on('postgres_changes', { event: '*', schema: 'public', table: 'meal_wishes' }, () => void loadWishes()).subscribe()
    return () => void supabase.removeChannel(ch)
  }, [loadWishes])

  useEffect(() => {
    supabase.from('profiles').select('*').eq('role', 'player').limit(1).maybeSingle().then(({ data }) => setPlayer(data as Profile | null))
  }, [])

  return (
    <div>
      <div className="flex justify-between items-center mb-3">
        <h1 className="font-display text-2xl font-black">Game Master</h1>
        <Link to="/profile" className="text-sm text-muted">Einstellungen</Link>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-3 -mx-4 px-4">
        {TABS.map((x) => (
          <button key={x} onClick={() => setTab(x)} className={`px-3 py-1.5 rounded-full text-sm whitespace-nowrap border ${tab === x ? 'bg-primary text-on-primary border-primary' : 'border-line'}`}>{x}{x === 'Shop' && wishes.length > 0 ? ` (${wishes.length})` : ''}</button>
        ))}
      </div>
      {!player && <Card className="mb-3"><p className="text-sm">Es gibt noch kein Spielerinnen-Konto. Lege es in Supabase unter Authentication an.</p></Card>}
      {tab === 'Bestellungen' && <Orders />}
      {tab === 'Shop' && <ShopAdmin wishes={wishes} onWishesChanged={loadWishes} />}
      {tab === 'Spielerin' && player && <PlayerAdmin player={player} onSaved={setPlayer} />}
      {tab === 'Quest senden' && player && <AdhocQuest player={player} />}
      {tab === 'Trainings' && <TrainingAdmin />}
      {tab === 'Bilder' && <ThemeImages />}
      {tab === 'Pokédex' && <PokedexAdmin />}
      {tab === 'Übungen' && <ExerciseAdmin />}
    </div>
  )
}

function Orders() {
  const [orders, setOrders] = useState<Order[]>([])
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    const { data } = await supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(50)
    setOrders((data ?? []) as Order[])
  }, [])

  useEffect(() => {
    void load()
    const ch = supabase.channel('orders-admin').on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => void load()).subscribe()
    return () => void supabase.removeChannel(ch)
  }, [load])

  async function setStatus(o: Order, s: OrderStatus) {
    setError('')
    const { error } = await supabase.rpc('set_order_status', { p_order_id: o.id, p_status: s })
    if (error) setError(errorMessage(error))
    void load()
  }

  const open = orders.filter((o) => !['completed', 'cancelled'].includes(o.status))
  const done = orders.filter((o) => ['completed', 'cancelled'].includes(o.status))
  return (
    <div>
      <SectionTitle>Offen ({open.length})</SectionTitle>
      {open.map((o) => (
        <Card key={o.id} className="mb-2">
          <div className="flex justify-between">
            <span className="font-semibold">{o.title_snapshot}</span>
            <span className="text-primary font-semibold">{STATUS_LABEL[o.status]}</span>
          </div>
          <p className="text-xs text-muted">{new Date(o.created_at).toLocaleString('de-DE')} · {o.points_paid} P</p>
          {o.note && <p className="text-sm mt-1">Wunsch: {o.note}</p>}
          <div className="flex gap-2 mt-2">
            {NEXT[o.status] && <Button className="flex-1" onClick={() => setStatus(o, NEXT[o.status]!)}>→ {STATUS_LABEL[NEXT[o.status]!]}</Button>}
            <Button variant="ghost" onClick={() => setStatus(o, 'cancelled')}>Stornieren</Button>
          </div>
        </Card>
      ))}
      {open.length === 0 && <p className="text-muted">Keine offenen Bestellungen.</p>}
      <ErrorText>{error}</ErrorText>
      <SectionTitle>Erledigt</SectionTitle>
      {done.slice(0, 15).map((o) => (
        <div key={o.id} className="flex justify-between text-sm py-1 border-b border-line">
          <span>{o.title_snapshot}</span><span className="text-muted">{STATUS_LABEL[o.status]}</span>
        </div>
      ))}
    </div>
  )
}

const emptyItem = { id: '', type: 'meal', title: '', description: '', image_url: '', calories: '', prep_time_min: '', ingredients: '', manual_price: '', active: true }
type ItemForm = typeof emptyItem

function ShopAdmin({ wishes, onWishesChanged }: { wishes: MealWish[]; onWishesChanged: () => Promise<void> }) {
  const { config } = useGame()
  const [items, setItems] = useState<ShopItem[]>([])
  const [form, setForm] = useState<ItemForm | null>(null)
  const [wish, setWish] = useState<MealWish | null>(null) // Wunsch, aus dem das Gericht gerade entsteht
  const [remove, setRemove] = useState<{ item: ShopItem; openOrders: number } | null>(null)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    const { data } = await supabase.from('shop_items').select('*').order('sort_order')
    setItems((data ?? []) as ShopItem[])
  }, [])
  useEffect(() => void load(), [load])

  const pricing = config ? { kcalFactor: Number(config.kcal_factor), timeFactor: Number(config.time_factor), roundingStep: config.price_rounding_step } : undefined

  function edit(i: ShopItem) {
    setForm({
      id: i.id, type: i.type, title: i.title, description: i.description, image_url: i.image_url ?? '',
      calories: i.calories?.toString() ?? '', prep_time_min: i.prep_time_min?.toString() ?? '', ingredients: i.ingredients ?? '',
      manual_price: i.manual_price?.toString() ?? '', active: i.active,
    })
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!form) return
    setError('')
    if (form.type === 'meal' && form.active && !form.calories && !form.manual_price) return setError('Bitte kcal oder einen festen Preis eintragen, sonst wäre das Gericht kostenlos. Für einen Entwurf „Im Shop sichtbar“ ausschalten.')
    const row = {
      type: form.type, title: form.title, description: form.description, image_url: form.image_url || null,
      calories: form.calories ? Number(form.calories) : null, prep_time_min: form.prep_time_min ? Number(form.prep_time_min) : null,
      ingredients: form.ingredients || null, manual_price: form.manual_price ? Number(form.manual_price) : null, active: form.active,
    }
    const res = form.id ? await supabase.from('shop_items').update(row).eq('id', form.id) : await supabase.from('shop_items').insert(row)
    if (res.error) return setError(errorMessage(res.error))
    if (wish) {
      const { error } = await supabase.from('meal_wishes').update({ status: 'done' }).eq('id', wish.id)
      if (error) setError(errorMessage(error))
      void onWishesChanged()
    }
    close()
    void load()
  }

  function close() {
    setForm(null)
    setWish(null)
  }

  function fromWish(w: MealWish) {
    setError('')
    setWish(w)
    setForm({ ...emptyItem, title: w.text })
  }

  async function dismissWish(w: MealWish) {
    setError('')
    const { error } = await supabase.from('meal_wishes').delete().eq('id', w.id)
    if (error) return setError(errorMessage(error))
    void onWishesChanged()
  }

  async function askRemove(item: ShopItem) {
    setError('')
    const { data, error } = await supabase.from('orders').select('id').eq('item_id', item.id).in('status', ['ordered', 'planned', 'cooking'])
    if (error) return setError(errorMessage(error))
    setRemove({ item, openOrders: (data ?? []).length })
  }

  async function confirmRemove() {
    if (!remove) return
    const { error } = await supabase.from('shop_items').delete().eq('id', remove.item.id)
    setRemove(null)
    if (error) return setError(errorMessage(error))
    void load()
  }

  if (form) {
    const set = (k: keyof ItemForm) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value })
    const auto = form.calories || form.prep_time_min ? autoPrice(Number(form.calories || 0), Number(form.prep_time_min || 0), pricing) : null
    return (
      <form onSubmit={save}>
        {wish && <Card className="mb-3"><p className="text-sm">Wunsch: {wish.text}</p></Card>}
        <Field label="Typ">
          <select className={inputClass} value={form.type} onChange={set('type')} disabled={form.type === 'system_item'}>
            <option value="meal">Gericht</option>
            <option value="reward">Gutschein</option>
            {form.type === 'system_item' && <option value="system_item">App-Item</option>}
          </select>
        </Field>
        <Field label="Titel"><input className={inputClass} value={form.title} onChange={set('title')} required /></Field>
        <Field label="Beschreibung"><input className={inputClass} value={form.description} onChange={set('description')} /></Field>
        {form.type === 'meal' && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Field label="kcal"><input className={inputClass} inputMode="numeric" value={form.calories} onChange={set('calories')} /></Field>
              <Field label="Kochzeit (Min.)"><input className={inputClass} inputMode="numeric" value={form.prep_time_min} onChange={set('prep_time_min')} /></Field>
            </div>
            <Field label="Zutaten"><input className={inputClass} value={form.ingredients} onChange={set('ingredients')} /></Field>
            <Field label="Foto (optional)">
              <div className="flex items-center gap-3">
                {form.image_url && <img src={form.image_url} alt="" className="w-16 h-16 object-cover rounded" />}
                <FilePick label={form.image_url ? 'Foto ersetzen' : 'Foto hochladen'} onFile={async (file) => {
                  try { setForm({ ...form, image_url: await uploadImage('shop/item', file) }) } catch (e) { setError(errorMessage(e)) }
                }} />
              </div>
            </Field>
          </>
        )}
        <Field label={`Fester Preis (leer = automatisch${auto != null ? `: ${auto} P` : ''})`}>
          <input className={inputClass} inputMode="numeric" value={form.manual_price} onChange={set('manual_price')} />
        </Field>
        <label className="flex items-center gap-2 mb-3"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Im Shop sichtbar</label>
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" className="flex-1" onClick={close}>Abbrechen</Button>
          <Button type="submit" className="flex-1">Speichern</Button>
        </div>
      </form>
    )
  }

  return (
    <div>
      {wishes.length > 0 && (
        <>
          <SectionTitle>Wünsche ({wishes.length})</SectionTitle>
          {wishes.map((w) => (
            <Card key={w.id} className="mb-2">
              <p className="break-words">{w.text}</p>
              <p className="text-xs text-muted">{new Date(w.created_at).toLocaleDateString('de-DE')}</p>
              <div className="flex gap-2 mt-2">
                <Button className="flex-1 text-sm" onClick={() => fromWish(w)}>Gericht anlegen</Button>
                <Button variant="ghost" className="text-sm" onClick={() => dismissWish(w)}>Entfernen</Button>
              </div>
            </Card>
          ))}
          <SectionTitle>Artikel</SectionTitle>
        </>
      )}
      <Button className="w-full mb-3" onClick={() => setForm({ ...emptyItem })}>Neuer Artikel</Button>
      <ErrorText>{error}</ErrorText>
      {items.map((i) => (
        <Card key={i.id} className={`mb-2 ${i.active ? '' : 'opacity-50'}`}>
          <div>
            <p className="font-semibold">{i.title}</p>
            <p className="text-xs text-muted">{i.type === 'meal' ? `${i.calories ?? '?'} kcal · ${i.prep_time_min ?? '?'} Min.` : i.type}{i.manual_price != null ? ` · ${i.manual_price} P fest` : ''}</p>
          </div>
          <div className="flex gap-2 mt-2">
            <Button variant="ghost" className="text-sm px-3 py-1" onClick={() => edit(i)}>Bearbeiten</Button>
            {i.type !== 'system_item' && <Button variant="ghost" className="text-sm px-3 py-1" onClick={() => askRemove(i)}>Löschen</Button>}
          </div>
        </Card>
      ))}
      <Modal open={Boolean(remove)} title={`„${remove?.item.title ?? ''}“ löschen?`} onClose={() => setRemove(null)}>
        <p>Der Artikel wird samt Zutaten endgültig gelöscht. Bereits gekaufte Bestellungen bleiben erhalten.</p>
        {remove && remove.openOrders > 0 && <p className="mt-2 font-semibold">Achtung: Dazu {remove.openOrders === 1 ? 'gibt es noch 1 offene Bestellung' : `gibt es noch ${remove.openOrders} offene Bestellungen`}.</p>}
        <p className="text-sm text-muted mt-2">Nur ausblenden geht über Bearbeiten, Haken bei „Im Shop sichtbar“ entfernen.</p>
        <div className="flex gap-2 mt-4">
          <Button variant="ghost" className="flex-1" onClick={() => setRemove(null)}>Abbrechen</Button>
          <Button variant="danger" className="flex-1" onClick={confirmRemove}>Löschen</Button>
        </div>
      </Modal>
    </div>
  )
}

function PlayerAdmin({ player, onSaved }: { player: Profile; onSaved: (p: Profile) => void }) {
  const [f, setF] = useState({
    display_name: player.display_name, height_cm: player.height_cm?.toString() ?? '', birth_date: player.birth_date ?? '',
    sex: player.sex ?? 'female', start_weight_kg: player.start_weight_kg?.toString() ?? '', target_weight_kg: player.target_weight_kg?.toString() ?? '',
    daily_kcal_target: player.daily_kcal_target?.toString() ?? '',
  })
  const [points, setPoints] = useState('')
  const [reason, setReason] = useState('')
  const [pauseDate, setPauseDate] = useState(todayLocal())
  const [confirmReset, setConfirmReset] = useState(false)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const num = (v: string) => (v ? Number(v.replace(',', '.')) : null)

  async function save(e: FormEvent) {
    e.preventDefault()
    setError('')
    const { data, error } = await supabase.from('profiles').update({
      display_name: f.display_name, height_cm: num(f.height_cm), birth_date: f.birth_date || null, sex: f.sex,
      start_weight_kg: num(f.start_weight_kg), target_weight_kg: num(f.target_weight_kg), daily_kcal_target: num(f.daily_kcal_target),
    }).eq('id', player.id).select().single()
    if (error) return setError(errorMessage(error))
    onSaved(data as Profile)
    setMsg('Gespeichert.')
  }

  async function adjust() {
    setError('')
    const { error } = await supabase.rpc('admin_adjust_points', { p_user: player.id, p_delta: Number(points), p_reason: reason })
    if (error) return setError(errorMessage(error))
    setMsg(`${points} Punkte gebucht.`)
    setPoints('')
    setReason('')
  }

  async function pause() {
    const { error } = await supabase.from('pause_days').upsert({ user_id: player.id, date: pauseDate, reason: 'pause' })
    if (error) return setError(errorMessage(error))
    setMsg(`${pauseDate} als Pause markiert. Die Serie bleibt an diesem Tag erhalten.`)
  }

  async function reset() {
    setError('')
    const { error } = await supabase.rpc('admin_reset_player', { p_user: player.id })
    setConfirmReset(false)
    if (error) return setError(errorMessage(error))
    setMsg('Spielstand zurückgesetzt. Profilwerte wie Gewicht und Größe sind geblieben.')
  }

  return (
    <div>
      <form onSubmit={save}>
        <Field label="Name"><input className={inputClass} value={f.display_name} onChange={set('display_name')} /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Größe (cm)"><input className={inputClass} inputMode="decimal" value={f.height_cm} onChange={set('height_cm')} /></Field>
          <Field label="Geburtsdatum"><input className={inputClass} type="date" value={f.birth_date} onChange={set('birth_date')} /></Field>
          <Field label="Startgewicht (kg)"><input className={inputClass} inputMode="decimal" value={f.start_weight_kg} onChange={set('start_weight_kg')} /></Field>
          <Field label="Zielgewicht (kg)"><input className={inputClass} inputMode="decimal" value={f.target_weight_kg} onChange={set('target_weight_kg')} /></Field>
          <Field label="Kalorienziel (kcal/Tag)"><input className={inputClass} inputMode="numeric" value={f.daily_kcal_target} onChange={set('daily_kcal_target')} /></Field>
          <Field label="Geschlecht (für Grundumsatz)">
            <select className={inputClass} value={f.sex} onChange={set('sex')}><option value="female">weiblich</option><option value="male">männlich</option></select>
          </Field>
        </div>
        <p className="text-xs text-muted mb-3">Das Kalorienziel ist die Grenze für Aufträge wie „3 Tage in Folge unter X kcal“. Es muss über 1.200 kcal liegen. Ein Tag zählt, sobald er im Tagebuch als vollständig bestätigt ist.</p>
        <Button type="submit" className="w-full">Speichern</Button>
      </form>

      <SectionTitle>Punkte buchen</SectionTitle>
      <div className="flex gap-2">
        <input className={`${inputClass} w-24`} placeholder="±P" inputMode="numeric" value={points} onChange={(e) => setPoints(e.target.value.replace(/[^\d-]/g, ''))} />
        <input className={inputClass} placeholder="Grund" value={reason} onChange={(e) => setReason(e.target.value)} />
        <Button onClick={adjust} disabled={!points}>Buchen</Button>
      </div>

      <SectionTitle>Pausentag (krank, Urlaub)</SectionTitle>
      <div className="flex gap-2">
        <input className={inputClass} type="date" value={pauseDate} onChange={(e) => setPauseDate(e.target.value)} />
        <Button onClick={pause}>Markieren</Button>
      </div>
      <SectionTitle>Zurücksetzen</SectionTitle>
      <Button variant="danger" className="w-full" onClick={() => setConfirmReset(true)}>Spielstand zurücksetzen</Button>
      {msg && <p className="text-sm text-primary mt-3">{msg}</p>}
      <ErrorText>{error}</ErrorText>
      <Modal open={confirmReset} title="Spielstand zurücksetzen?" onClose={() => setConfirmReset(false)}>
        <p>Löscht Punkte, XP, Orden, Serie, Bestellungen, Kalorien- und Gewichtseinträge von {player.display_name}. Das lässt sich nicht rückgängig machen.</p>
        <div className="flex gap-2 mt-4">
          <Button variant="ghost" className="flex-1" onClick={() => setConfirmReset(false)}>Abbrechen</Button>
          <Button variant="danger" className="flex-1" onClick={reset}>Zurücksetzen</Button>
        </div>
      </Modal>
    </div>
  )
}

function AdhocQuest({ player }: { player: Profile }) {
  const { profile } = useAuth()
  const { tracks } = useGame()
  const { trackName } = useTheme()
  const areas = tracks.filter((tr) => tr.category === 'base')
  const [f, setF] = useState({ title: '', description: '', duration: '20', points: '80', xp: '120', area: 'track_strength', second: '', video: '' })
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const set = (k: keyof typeof f) => (ev: { target: { value: string } }) => setF({ ...f, [k]: ev.target.value })

  async function send(ev: FormEvent) {
    ev.preventDefault()
    setError('')
    const split = f.second && f.second !== f.area ? { [f.area]: 70, [f.second]: 30 } : { [f.area]: 100 }
    const minutes = Number(f.duration)
    const video = f.video.trim() ? youtubeId(f.video) : null
    if (f.video.trim() && !video) return setError('Das ist kein gültiger YouTube-Link.')
    const { error } = await supabase.from('quests').insert({
      id: `custom_${Date.now()}`,
      title: f.title,
      description: f.description,
      est_duration_min: minutes,
      segments_json: [{ label: f.title, seconds: minutes * 60, kind: 'work' }],
      track_xp_splits_json: split,
      total_xp: Number(f.xp),
      base_points: Number(f.points),
      is_custom: true,
      video_id: video,
      assigned_to: player.id,
    })
    if (error) return setError(errorMessage(error))
    setMsg(`„${f.title}“ ist jetzt bei ${player.display_name} auf dem Startbildschirm.`)
    setF({ ...f, title: '', description: '', video: '' })
  }

  if (!profile) return null
  return (
    <form onSubmit={send}>
      <Field label="Titel"><input className={inputClass} value={f.title} onChange={set('title')} required /></Field>
      <Field label="Beschreibung / Übungen"><textarea className={inputClass} rows={3} value={f.description} onChange={set('description')} /></Field>
      <Field label="YouTube-Link (optional, macht daraus ein Videotraining)"><input className={inputClass} inputMode="url" value={f.video} onChange={set('video')} /></Field>
      <div className="grid grid-cols-3 gap-2">
        <Field label="Minuten"><input className={inputClass} inputMode="numeric" value={f.duration} onChange={set('duration')} /></Field>
        <Field label="Punkte"><input className={inputClass} inputMode="numeric" value={f.points} onChange={set('points')} /></Field>
        <Field label="XP"><input className={inputClass} inputMode="numeric" value={f.xp} onChange={set('xp')} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Bereich">
          <select className={inputClass} value={f.area} onChange={set('area')}>
            {areas.map((tr) => <option key={tr.id} value={tr.id}>{trackName(tr.id)}</option>)}
          </select>
        </Field>
        <Field label="Zweiter Bereich (30 % der XP)">
          <select className={inputClass} value={f.second} onChange={set('second')}>
            <option value="">keiner</option>
            {areas.filter((tr) => tr.id !== f.area).map((tr) => <option key={tr.id} value={tr.id}>{trackName(tr.id)}</option>)}
          </select>
        </Field>
      </div>
      <Button type="submit" className="w-full">An {player.display_name} senden</Button>
      {msg && <p className="text-sm text-primary mt-3">{msg}</p>}
      <ErrorText>{error}</ErrorText>
    </form>
  )
}
