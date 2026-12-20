import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { TypeEmblem } from './Emblems'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`bg-surface border border-line rounded-card p-4 ${className}`}>{children}</div>
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' }
export function Button({ variant = 'primary', className = '', ...rest }: BtnProps) {
  const styles = {
    primary: 'bg-primary text-on-primary',
    ghost: 'bg-transparent text-fg border border-line',
    danger: 'bg-red-600 text-white',
  }[variant]
  return (
    <button
      {...rest}
      className={`${styles} rounded-btn px-4 py-2.5 font-semibold disabled:opacity-40 active:scale-[0.98] transition ${className}`}
    />
  )
}

export function ProgressBar({ value, color }: { value: number; color?: string }) {
  return (
    <div className="h-2.5 w-full rounded-full bg-line overflow-hidden">
      <div
        className="h-full rounded-full transition-all duration-700"
        style={{ width: `${Math.min(100, Math.max(0, value * 100))}%`, background: color ?? 'var(--t-primary)' }}
      />
    </div>
  )
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="w-full max-w-md bg-surface text-fg rounded-card p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-display text-lg font-bold mb-3">{title}</h2>
        {children}
      </div>
    </div>
  )
}

export function TrackAvatar({ name, color, size = 48, hidden = false, image, trackId }: { name: string; color: string; size?: number; hidden?: boolean; image?: string; trackId?: string }) {
  if (image && !hidden) {
    // Längste Bildseite = Kantenlänge: ganzes Bild sichtbar, nichts wird abgeschnitten
    return (
      <div className="shrink-0 border-2 overflow-hidden flex items-center justify-center"
        style={{ width: size, height: size, borderColor: color, borderRadius: '22%', background: `color-mix(in srgb, ${color} 12%, var(--t-surface))` }}>
        <img src={image} alt={name} className="w-full h-full object-contain" />
      </div>
    )
  }
  return (
    <div
      className="rounded-full flex items-center justify-center font-display font-bold text-white shrink-0"
      style={{ width: size, height: size, background: hidden ? '#94A3B8' : color, fontSize: size * 0.4, opacity: hidden ? 0.6 : 1 }}
      aria-label={hidden ? 'Unbekannt' : name}
    >
      {hidden ? '?' : trackId ? <TypeEmblem trackId={trackId} size={size * 0.55} color="#FFFFFF" /> : name.slice(0, 1)}
    </div>
  )
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="font-display text-sm font-bold uppercase tracking-wide text-muted mt-5 mb-2">{children}</h2>
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null
  return <p className="text-sm text-red-600 mt-2">{children}</p>
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block mb-3">
      <span className="block text-sm text-muted mb-1">{label}</span>
      {children}
    </label>
  )
}

export const inputClass = 'w-full rounded-lg border border-line bg-surface text-fg px-3 py-2 outline-none focus:border-primary'
