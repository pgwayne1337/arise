import type { QuestRating as Rating } from '../lib/types'

const OPTIONS: { id: Rating; label: string; hint: string; icon: string }[] = [
  // Gewicht und Daumen nach unten als schlichte Linien-Icons
  { id: 'too_hard', label: 'Zu schwer', hint: 'Es kommt frühestens einen Rang höher wieder.', icon: 'M3 9v6M6 6v12M6 12h12M18 6v12M21 9v6' },
  { id: 'disliked', label: 'Gefällt mir nicht', hint: 'Es wird dir nicht mehr angezeigt.', icon: 'M17 3h3v11h-3M17 14l-5 7c-1.5 0-2.5-1-2.5-2.5V15H5a2 2 0 0 1-2-2.4l1.4-7A2 2 0 0 1 6.4 4H14l3 1' },
]

/** Freiwillige Bewertung. Noch einmal tippen nimmt die Auswahl zurück. */
export function QuestRating({ value, onChange, disabled = false }: { value: Rating | null; onChange: (r: Rating | null) => void; disabled?: boolean }) {
  const hint = OPTIONS.find((o) => o.id === value)?.hint
  return (
    <div className="mt-5 pt-4 border-t border-line">
      <p className="text-sm text-muted">Hat etwas nicht gepasst? (freiwillig)</p>
      <div className="grid grid-cols-2 gap-2 mt-2">
        {OPTIONS.map((o) => (
          <button key={o.id} type="button" disabled={disabled} aria-pressed={value === o.id} onClick={() => onChange(value === o.id ? null : o.id)}
            className={`flex items-center justify-center gap-2 rounded-btn border px-2 py-2.5 text-sm font-semibold ${value === o.id ? 'bg-primary text-on-primary border-primary' : 'border-line'}`}>
            <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={o.icon} /></svg>
            {o.label}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted mt-2 min-h-4">{hint}</p>
    </div>
  )
}
