import { useState, type FormEvent } from 'react'
import { Button, ErrorText, Field, inputClass } from '../components/ui'
import { errorMessage } from '../lib/errors'
import { isConfigured, supabase } from '../lib/supabase'

export function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setError(error.message === 'Invalid login credentials' ? 'E-Mail oder Passwort falsch.' : errorMessage(error))
    setBusy(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm">
        <h1 className="font-display text-4xl font-black text-primary mb-1">Arise</h1>
        <p className="text-muted mb-6">Anmelden, um weiterzumachen.</p>
        {!isConfigured && <ErrorText>Die App ist noch nicht mit der Datenbank verbunden (Supabase-Werte fehlen im Build).</ErrorText>}
        <Field label="E-Mail">
          <input className={inputClass} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Passwort">
          <input className={inputClass} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        <Button type="submit" disabled={busy} className="w-full mt-2">{busy ? 'Moment …' : 'Anmelden'}</Button>
        <ErrorText>{error}</ErrorText>
      </form>
    </div>
  )
}
