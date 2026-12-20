import { useMemo, useState } from 'react'
import { usePokemon, type DexEntry } from './PokemonProvider'
import { PokeDetail, PokeImg } from './ui'

type Filter = 'all' | 'caught' | 'missing'

/** Pokédex der Spielerin: gefangene Arten farbig, fehlende als Silhouette */
export function PlayerDex() {
  const { speciesList, mine } = usePokemon()
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<DexEntry | null>(null)

  const active = useMemo(() => speciesList.filter((s) => s.active || mine[s.dex]), [speciesList, mine])
  const caught = active.filter((s) => mine[s.dex]).length
  const q = query.trim().toLowerCase()
  const list = active.filter((s) =>
    (filter === 'all' || (filter === 'caught') === Boolean(mine[s.dex]))
    && (!q || String(s.dex) === q || (mine[s.dex] && s.name_de.toLowerCase().includes(q))))

  return (
    <div className="mt-3">
      <div className="flex items-baseline justify-between">
        <p className="font-display font-bold text-lg tabular">{caught} / {active.length} gefangen</p>
        <p className="text-xs text-muted tabular">{Object.values(mine).reduce((n, p) => n + p.caught_count, 0)} Fänge insgesamt</p>
      </div>
      <div className="flex gap-2 mt-2">
        {(['all', 'caught', 'missing'] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-full text-sm border ${filter === f ? 'bg-primary text-on-primary border-primary' : 'border-line bg-surface'}`}>
            {{ all: 'Alle', caught: 'Gefangen', missing: 'Fehlend' }[f]}
          </button>
        ))}
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Suche"
          className="flex-1 min-w-0 px-3 py-1.5 rounded-full border border-line bg-surface text-sm" />
      </div>
      <div className="grid grid-cols-4 gap-2 mt-3">
        {list.map((s) => {
          const p = mine[s.dex]
          return (
            <button key={s.dex} onClick={() => setOpen(s)}
              className="relative bg-surface border border-line rounded-card p-1.5 flex flex-col items-center active:scale-95 transition-transform">
              <PokeImg sp={s} size={56} thumb silhouette={!p} />
              <span className="text-[10px] text-muted tabular">#{String(s.dex).padStart(3, '0')}</span>
              <span className="text-[11px] font-semibold leading-tight truncate w-full text-center">{p ? s.name_de : '???'}</span>
              {p && p.caught_count > 1 && (
                <span className="absolute top-1 right-1 text-[10px] font-bold tabular bg-primary text-on-primary rounded-full px-1.5">{p.caught_count}</span>
              )}
              {p?.has_shiny && <span className="absolute top-1 left-1.5 text-amber-500 text-sm leading-none" title="Schillernd gefangen">★</span>}
            </button>
          )
        })}
      </div>
      {list.length === 0 && <p className="text-muted mt-3">Nichts gefunden.</p>}
      {open && <PokeDetail sp={open} onClose={() => setOpen(null)} />}
    </div>
  )
}
