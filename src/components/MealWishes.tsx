import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../lib/auth'
import { errorMessage } from '../lib/errors'
import { supabase } from '../lib/supabase'
import type { MealWish } from '../lib/types'
import { Button, Card, ErrorText, SectionTitle, inputClass } from './ui'

/** Gerichtswünsche der Spielerin: freier Text, das Rezept legt der GM an. */
export function MealWishes() {
  const { profile } = useAuth()
  const [wishes, setWishes] = useState<MealWish[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!profile) return
    const { data } = await supabase.from('meal_wishes').select('*').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(20)
    setWishes((data ?? []) as MealWish[])
  }, [profile])
  useEffect(() => void load(), [load])

  async function send(e: FormEvent) {
    e.preventDefault()
    if (busy || !text.trim()) return
    setBusy(true)
    setError('')
    const { error } = await supabase.from('meal_wishes').insert({ text: text.trim() })
    setBusy(false)
    if (error) return setError(errorMessage(error))
    setText('')
    await load()
  }

  async function withdraw(id: string) {
    setError('')
    const { error } = await supabase.from('meal_wishes').delete().eq('id', id)
    if (error) return setError(errorMessage(error))
    await load()
  }

  return (
    <>
      <SectionTitle>Gericht wünschen</SectionTitle>
      <Card>
        <form onSubmit={send}>
          <textarea className={inputClass} rows={2} maxLength={300} aria-label="Gericht wünschen" placeholder="Worauf hast du Lust?" value={text} onChange={(e) => setText(e.target.value)} />
          <Button type="submit" className="w-full mt-2" disabled={busy || !text.trim()}>Wunsch abschicken</Button>
        </form>
        <ErrorText>{error}</ErrorText>
        {wishes.map((w) => (
          <div key={w.id} className="flex justify-between items-center gap-3 mt-3 pt-3 border-t border-line">
            <span className="text-sm min-w-0 break-words">{w.text}</span>
            {w.status === 'done'
              ? <span className="text-sm text-primary font-semibold shrink-0">Im Shop</span>
              : <Button variant="ghost" className="text-xs px-3 py-1 shrink-0" onClick={() => withdraw(w.id)}>Zurückziehen</Button>}
          </div>
        ))}
      </Card>
    </>
  )
}
