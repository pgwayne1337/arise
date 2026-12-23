import { useCallback, useEffect, useState } from 'react'
import { errorMessage } from '../lib/errors'
import { useDeviceSetting } from '../lib/deviceSetting'
import { connectScale, installHealthConnect, openHealthConnect, scaleKey, scaleSupported, syncScale } from '../lib/scale'
import { Button, ErrorText, Modal } from './ui'

/** Waage verbinden und beim Öffnen abgleichen, nur in der Android-App */
export function ScaleLink({ userId, onSynced }: { userId: string; onSynced: () => void }) {
  const [on, setOn] = useDeviceSetting(scaleKey(userId), () => false)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [missing, setMissing] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  const sync = useCallback(async (manual: boolean) => {
    setError('')
    try {
      const days = await syncScale(userId)
      if (days > 0) onSynced()
      if (manual) setNote(days > 0 ? `${days} ${days === 1 ? 'Tag' : 'Tage'} übernommen.` : 'Keine neue Messung gefunden.')
    } catch (e) {
      setError(errorMessage(e))
    }
  }, [userId, onSynced])

  useEffect(() => {
    if (!scaleSupported || !on) return
    void sync(false)
    const onVisible = () => document.visibilityState === 'visible' && void sync(false)
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [on, sync])

  if (!scaleSupported) return null

  async function connect() {
    setBusy(true)
    setError('')
    try {
      const result = await connectScale()
      setMissing(result === 'missing')
      if (result === 'missing') setError('Health Connect fehlt auf diesem Handy oder ist veraltet.')
      else if (result === 'denied') setError('Ohne Freigabe für „Gewicht“ kann Arise die Waage nicht lesen.')
      else {
        setOn(true) // löst den ersten Abgleich aus
        setOpen(false)
      }
    } catch (e) {
      setError(errorMessage(e))
    }
    setBusy(false)
  }

  async function run(action: () => Promise<unknown>) {
    try { await action() } catch (e) { setError(errorMessage(e)) }
  }

  return (
    <div className="mt-3 pt-3 border-t border-line text-sm">
      {on ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">✓ Waage verbunden</span>
          <span className="flex gap-4 text-muted">
            <button className="underline" onClick={() => void sync(true)}>Abgleichen</button>
            <button className="underline" onClick={() => { setOn(false); setNote(''); setError('') }}>Trennen</button>
          </span>
        </div>
      ) : (
        <Button variant="ghost" className="w-full" onClick={() => setOpen(true)}>Waage verbinden</Button>
      )}
      {note && <p className="text-muted mt-2">{note}</p>}
      {on && error && <><ErrorText>{error}</ErrorText><button className="underline text-muted" onClick={() => void run(openHealthConnect)}>Health Connect öffnen</button></>}
      <Modal open={open} onClose={() => { setOpen(false); setError('') }} title="Waage verbinden">
        <ol className="list-decimal pl-5 space-y-1 mb-3">
          <li>In der App deiner Waage „Health Connect“ einschalten und das Gewicht freigeben.</li>
          <li>Hier auf „Freigeben“ tippen und Arise das Lesen erlauben.</li>
        </ol>
        <p className="text-sm text-muted mb-3">Arise liest nur das Gewicht der letzten 30 Tage. Tage, die du selbst eingetragen hast, bleiben. Nur auf dem Handy verbinden, auf dem deine eigene Waage angemeldet ist.</p>
        <ErrorText>{error}</ErrorText>
        <Button className="w-full" disabled={busy} onClick={() => void connect()}>{busy ? 'Moment …' : 'Freigeben'}</Button>
        <Button variant="ghost" className="w-full mt-2" onClick={() => void run(missing ? installHealthConnect : openHealthConnect)}>{missing ? 'Health Connect installieren' : 'Health Connect öffnen'}</Button>
      </Modal>
    </div>
  )
}
