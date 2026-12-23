import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button, Card, ErrorText, SectionTitle, inputClass } from '../components/ui'
import { errorMessage } from '../lib/errors'
import { supabase } from '../lib/supabase'
import { Model3D } from '../pokemon/Model3D'
import { MAX_LEVEL, RANKS, TRACK_IDS, TYPES, TYPE_KEYS, type Rank, type Species } from '../pokemon/meta'
import { playAudio } from '../lib/sound'
import { modelUrl, speciesImage } from '../pokemon/sources'
import { THEMES } from '../theme/ThemeProvider'
import { FilePick, uploadImage } from './Media'

const trainer = THEMES.trainer_edition
const trackLabel = (id: string) => (trainer.tracks[id] ? `${trainer.tracks[id].subtitle} · ${trainer.tracks[id].name}` : id)
const trackShort = (id: string) => trainer.tracks[id]?.name ?? id
const trackColor = (id: string) => trainer.trackSkins[id]?.colors.primary ?? '#64748B'
/** Schriftfarbe für farbige Chips: dunkel auf hellen Farben (z. B. Elektro-Gelb) */
const onColor = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  const l = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
  return l > 0.6 ? '#1E293B' : '#FFFFFF'
}
const NONE = '__none'
const PAGE = 60

const RANK_COLOR: Record<Rank, string> = { E: '#94A3B8', D: '#22C55E', C: '#3B82F6', B: '#A855F7', A: '#F59E0B', S: '#EF4444' }

export function TypeBadge({ type }: { type: string }) {
  const t = TYPES[type]
  return <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold" style={{ background: t?.color ?? '#999', color: onColor(t?.color ?? '#999999') }}>{t?.de ?? type}</span>
}

export function RankBadge({ rank, auto }: { rank: Rank; auto?: boolean }) {
  return (
    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-black text-white" title={auto ? 'automatisch' : 'vom GM gesetzt'}
      style={{ background: RANK_COLOR[rank], outline: auto ? undefined : '2px solid var(--t-text)', outlineOffset: 1 }}>{rank}</span>
  )
}

type Filter = { q: string; types: string[]; ranks: Rank[]; track: string; status: 'alle' | 'aktiv' | 'inaktiv'; img: 'alle' | 'mit' | 'ohne'; legend: boolean }
const EMPTY: Filter = { q: '', types: [], ranks: [], track: '', status: 'alle', img: 'alle', legend: false }
type Sort = 'dex' | 'name' | 'rank' | 'bst' | 'capture'

/** Pokémon-Datenbank für den GM: Übersicht, Filter, Bearbeitung */
export function PokedexAdmin() {
  const [all, setAll] = useState<Species[]>([])
  const [loading, setLoading] = useState(true)
  const [f, setF] = useState<Filter>(EMPTY)
  const [sort, setSort] = useState<Sort>('dex')
  const [limit, setLimit] = useState(PAGE)
  const [openDex, setOpenDex] = useState<number | null>(null)

  const load = useCallback(async () => {
    const { data } = await supabase.from('pokemon_catalog').select('*').order('dex')
    setAll((data ?? []) as Species[])
    setLoading(false)
  }, [])
  useEffect(() => void load(), [load])
  const open = all.find((x) => x.dex === openDex) ?? null

  const filtered = useMemo(() => {
    const q = f.q.trim().toLowerCase()
    const list = all.filter((p) =>
      (!q || p.name_de.toLowerCase().includes(q) || p.name_en.toLowerCase().includes(q) || String(p.dex) === q.replace('#', '')) &&
      (!f.types.length || f.types.includes(p.type1) || (p.type2 != null && f.types.includes(p.type2))) &&
      (!f.ranks.length || f.ranks.includes(p.rank)) &&
      (!f.track || (f.track === NONE ? p.tracks.length === 0 : p.tracks.includes(f.track))) &&
      (f.status === 'alle' || (f.status === 'aktiv') === p.active) &&
      (f.img === 'alle' || (f.img === 'mit') === Boolean(p.image_url)) &&
      (!f.legend || p.is_legendary || p.is_mythical))
    const by: Record<Sort, (a: Species, b: Species) => number> = {
      dex: (a, b) => a.dex - b.dex,
      name: (a, b) => a.name_de.localeCompare(b.name_de, 'de'),
      rank: (a, b) => RANKS.indexOf(a.rank) - RANKS.indexOf(b.rank) || a.dex - b.dex,
      bst: (a, b) => b.bst - a.bst,
      capture: (a, b) => a.capture_rate - b.capture_rate,
    }
    return list.sort(by[sort])
  }, [all, f, sort])

  // Übersicht: fangbare Pokémon je Bereich und Rang
  const matrix = useMemo(() => {
    const act = all.filter((p) => p.active)
    return {
      rows: TRACK_IDS.map((t) => ({ t, counts: RANKS.map((r) => act.filter((p) => p.rank === r && p.tracks.includes(t)).length) })),
      none: act.filter((p) => p.tracks.length === 0 && !p.starter_family),
      active: act.length,
      withImage: all.filter((p) => p.image_url).length,
    }
  }, [all])
  const noneByType = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of matrix.none) for (const t of [p.type1, p.type2]) if (t) m.set(t, (m.get(t) ?? 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [matrix.none])

  const set = (patch: Partial<Filter>) => { setF((x) => ({ ...x, ...patch })); setLimit(PAGE) }
  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v])

  if (loading) return <p className="text-muted">Lade Pokémon-Datenbank …</p>
  if (!all.length) return <p className="text-muted">Noch keine Pokémon in der Datenbank. Der nächste Deploy spielt sie ein.</p>

  return (
    <div>
      <div className="grid gap-2 sm:grid-cols-3 mb-3">
        <Card><p className="text-xs text-muted">Pokémon gesamt</p><p className="text-2xl font-black tabular">{all.length}</p><p className="text-xs text-muted">{matrix.active} aktiv</p></Card>
        <Card><p className="text-xs text-muted">Mit eigenem Bild</p><p className="text-2xl font-black tabular">{matrix.withImage}</p><p className="text-xs text-muted">sonst HOME-Bild als Ersatz</p></Card>
        <Card><p className="text-xs text-muted">Nicht fangbar (kein passender Bereich)</p><p className="text-2xl font-black tabular">{matrix.none.length}</p>
          <button className="text-xs underline text-muted" onClick={() => set({ ...EMPTY, track: NONE })}>anzeigen</button></Card>
      </div>

      <Card className="mb-3 overflow-x-auto">
        <p className="font-semibold mb-2">Fangbar je Bereich und Rang <span className="text-xs text-muted font-normal">(aktive Pokémon, Klick filtert)</span></p>
        <table className="w-full text-sm tabular">
          <thead><tr className="text-muted text-xs"><th className="text-left font-normal py-1">Bereich (Element)</th>{RANKS.map((r) => <th key={r} className="font-normal w-12">{r}</th>)}<th className="font-normal w-14">Summe</th></tr></thead>
          <tbody>
            {matrix.rows.map(({ t, counts }) => (
              <tr key={t} className="border-t border-line">
                <td className="py-1.5"><span className="inline-block w-2.5 h-2.5 rounded-full mr-2" style={{ background: trackColor(t) }} />{trackLabel(t)}</td>
                {counts.map((n, i) => (
                  <td key={i} className="text-center">
                    <button className={`w-10 rounded ${n < 5 ? 'text-red-600 font-bold' : ''} hover:bg-line`} onClick={() => set({ ...EMPTY, track: t, ranks: [RANKS[i]] })}>{n}</button>
                  </td>
                ))}
                <td className="text-center font-semibold">{counts.reduce((a, b) => a + b, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {noneByType.length > 0 && (
          <p className="text-xs text-muted mt-2">Ohne passenden Bereich nach Typ: {noneByType.map(([t, n]) => `${TYPES[t]?.de ?? t} ${n}`).join(' · ')}</p>
        )}
      </Card>

      <Card className="mb-3">
        <div className="flex flex-wrap gap-2 items-center">
          <input className={`${inputClass} max-w-xs`} placeholder="Name oder Nummer …" value={f.q} onChange={(e) => set({ q: e.target.value })} />
          <select className={`${inputClass} max-w-[14rem]`} value={f.track} onChange={(e) => set({ track: e.target.value })}>
            <option value="">Alle Bereiche</option>
            {TRACK_IDS.map((t) => <option key={t} value={t}>{trackLabel(t)}</option>)}
            <option value={NONE}>Nicht fangbar</option>
          </select>
          <select className={`${inputClass} max-w-[10rem]`} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="dex">Nach Nummer</option><option value="name">Nach Name</option><option value="rank">Nach Rang</option>
            <option value="bst">Nach Stärke</option><option value="capture">Nach Seltenheit (Fangrate)</option>
          </select>
          <select className={`${inputClass} max-w-[9rem]`} value={f.status} onChange={(e) => set({ status: e.target.value as Filter['status'] })}>
            <option value="alle">Alle</option><option value="aktiv">Nur aktive</option><option value="inaktiv">Nur inaktive</option>
          </select>
          <select className={`${inputClass} max-w-[10rem]`} value={f.img} onChange={(e) => set({ img: e.target.value as Filter['img'] })}>
            <option value="alle">Bild egal</option><option value="mit">Mit Bild</option><option value="ohne">Ohne Bild</option>
          </select>
          <label className="text-sm flex items-center gap-1"><input type="checkbox" checked={f.legend} onChange={(e) => set({ legend: e.target.checked })} /> Legendär</label>
          <button className="text-sm underline text-muted ml-auto" onClick={() => set(EMPTY)}>Filter zurücksetzen</button>
        </div>
        <div className="flex flex-wrap gap-1 mt-2">
          {RANKS.map((r) => (
            <button key={r} onClick={() => set({ ranks: toggle(f.ranks, r) })} className={`px-2.5 py-1 rounded-full text-xs font-bold border ${f.ranks.includes(r) ? 'text-white' : 'border-line'}`}
              style={f.ranks.includes(r) ? { background: RANK_COLOR[r], borderColor: RANK_COLOR[r] } : undefined}>Rang {r}</button>
          ))}
          <span className="w-2" />
          {TYPE_KEYS.map((t) => (
            <button key={t} onClick={() => set({ types: toggle(f.types, t) })} className={`px-2 py-1 rounded-full text-xs border ${f.types.includes(t) ? 'text-white' : 'border-line'}`}
              style={f.types.includes(t) ? { background: TYPES[t].color, borderColor: TYPES[t].color } : undefined}>{TYPES[t].de}</button>
          ))}
        </div>
      </Card>

      <p className="text-sm text-muted mb-2">{filtered.length} Treffer</p>
      <div className="overflow-x-auto rounded-card border border-line bg-surface">
        <table className="w-full text-sm">
          <thead className="text-xs text-muted bg-bg">
            <tr>
              <th className="p-2 text-left font-normal w-16"></th><th className="p-2 text-left font-normal">Nr.</th><th className="p-2 text-left font-normal">Name</th>
              <th className="p-2 text-left font-normal">Typ</th><th className="p-2 font-normal">Rang</th><th className="p-2 text-left font-normal">Fangbar in</th>
              <th className="p-2 font-normal hidden md:table-cell">Stärke</th><th className="p-2 font-normal hidden md:table-cell">Fangrate</th><th className="p-2 font-normal hidden lg:table-cell">Stufe</th>
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, limit).map((p) => (
              <tr key={p.dex} onClick={() => setOpenDex(p.dex)} className={`border-t border-line cursor-pointer hover:bg-bg ${p.active ? '' : 'opacity-45'}`}>
                <td className="p-1"><img src={p.custom_sprite_url ?? p.thumb_url ?? speciesImage(p)} alt="" loading="lazy" className="w-12 h-12 object-contain" /></td>
                <td className="p-2 tabular text-muted">#{p.dex}</td>
                <td className="p-2"><p className="font-semibold">{p.name_de}{(p.is_legendary || p.is_mythical) && <span className="ml-1 text-xs text-amber-600">legendär</span>}</p><p className="text-xs text-muted">{p.genus_de}</p></td>
                <td className="p-2"><div className="flex flex-wrap gap-1"><TypeBadge type={p.type1} />{p.type2 && <TypeBadge type={p.type2} />}</div></td>
                <td className="p-2 text-center"><RankBadge rank={p.rank} auto={!p.rank_override} /></td>
                <td className="p-2">
                  <div className="flex flex-wrap gap-1">
                    {p.starter_family ? <span className="text-xs text-muted">Partner (Evoli-Familie)</span>
                      : p.tracks.length ? p.tracks.map((t) => <span key={t} className="px-1.5 py-0.5 rounded text-[11px]" style={{ background: trackColor(t), color: onColor(trackColor(t)) }}>{trackShort(t)}</span>)
                      : <span className="text-xs text-red-600">kein Bereich</span>}
                    {p.tracks_override && <span className="text-[11px] text-muted">(GM)</span>}
                  </div>
                </td>
                <td className="p-2 text-center tabular hidden md:table-cell">{p.bst}</td>
                <td className="p-2 text-center tabular hidden md:table-cell">{p.capture_rate}</td>
                <td className="p-2 text-center hidden lg:table-cell">{p.stage + 1}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {filtered.length > limit && <Button variant="ghost" className="w-full mt-2" onClick={() => setLimit(limit + PAGE)}>Weitere {Math.min(PAGE, filtered.length - limit)} anzeigen</Button>}

      {open && <SpeciesDetail key={open.dex} sp={open} all={all} onClose={() => setOpenDex(null)} onOpen={(x) => setOpenDex(x.dex)}
        onSaved={async () => { await load() }} />}
    </div>
  )
}

const STAT_LABEL: [keyof Species['stats'], string][] = [['hp', 'KP'], ['atk', 'Angriff'], ['def', 'Verteidigung'], ['spa', 'Sp.-Angriff'], ['spd', 'Sp.-Verteidigung'], ['spe', 'Initiative']]

function SpeciesDetail({ sp, all, onClose, onOpen, onSaved }: { sp: Species; all: Species[]; onClose: () => void; onOpen: (s: Species) => void; onSaved: () => Promise<void> }) {
  const [shiny, setShiny] = useState(false)
  const [show3d, setShow3d] = useState(false)
  const [rank, setRank] = useState<Rank | ''>(sp.rank_override ?? '')
  const [tracks, setTracks] = useState<string[] | null>(sp.tracks_override)
  const [active, setActive] = useState(sp.active)
  const [notes, setNotes] = useState(sp.gm_notes)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const byDex = (d: number | null) => all.find((x) => x.dex === d)
  const prev = byDex(sp.evolves_from)
  const next = sp.evolves_into.map(byDex).filter(Boolean) as Species[]
  const effTracks = tracks ?? sp.auto_tracks

  async function save(extra: Partial<Species> = {}) {
    setBusy(true)
    setError('')
    const { error } = await supabase.from('pokemon_species').update({
      rank_override: rank || null, tracks_override: tracks, active, gm_notes: notes, updated_at: new Date().toISOString(), ...extra,
    }).eq('dex', sp.dex)
    setBusy(false)
    if (error) return setError(errorMessage(error))
    setSaved(true)
    await onSaved()
  }

  async function upload(file: File, isShiny: boolean) {
    try {
      setBusy(true)
      const url = await uploadImage(`pokemon/${sp.dex}${isShiny ? '-shiny' : ''}`, file)
      await save(isShiny ? { custom_sprite_shiny_url: url } : { custom_sprite_url: url })
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-start sm:items-center justify-center p-3 overflow-y-auto" onClick={onClose}>
      <div className="w-full max-w-3xl bg-surface text-fg rounded-card p-4 sm:p-5 shadow-xl my-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-start gap-3">
          <div>
            <p className="text-xs text-muted tabular">#{sp.dex} · {sp.region_dex} · Generation {sp.generation}</p>
            <h2 className="font-display text-2xl font-black">{sp.name_de} <span className="text-base font-normal text-muted">({sp.name_en})</span></h2>
            <p className="text-sm text-muted">{sp.genus_de}</p>
          </div>
          <button className="text-muted px-2 py-1" onClick={onClose}>Schließen</button>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 mt-3">
          <div>
            <div className="rounded-card bg-bg h-64 flex items-center justify-center overflow-hidden">
              {show3d ? <Model3D key={`${sp.dex}-${shiny}`} src={modelUrl(sp.dex, shiny)} alt={sp.name_de} size={256} />
                : <img src={speciesImage(sp, shiny)} alt={sp.name_de} className="max-h-60 max-w-full object-contain" />}
            </div>
            <div className="flex gap-1 mt-2 flex-wrap">
              {[false, true].map((s) => (
                <button key={String(s)} onClick={() => setShiny(s)} className={`px-3 py-1 rounded-full text-xs border ${shiny === s ? 'bg-primary text-on-primary border-primary' : 'border-line'}`}>{s ? 'Shiny' : 'Normal'}</button>
              ))}
              {sp.cry_url && <button onClick={() => playAudio(sp.cry_url!)} className="px-3 py-1 rounded-full text-xs border border-line">Ruf</button>}
              {sp.cry_legacy_url && <button onClick={() => playAudio(sp.cry_legacy_url!)} className="px-3 py-1 rounded-full text-xs border border-line">Ruf (alt)</button>}
              <button onClick={() => setShow3d(!show3d)} className={`px-3 py-1 rounded-full text-xs border ${show3d ? 'bg-primary text-on-primary border-primary' : 'border-line'}`}>3D</button>
            </div>
            <p className="text-xs text-muted mt-2">Bildquelle: {sp.custom_sprite_url ? 'eigener Upload' : sp.sprite_source ?? 'HOME-Ersatzbild (Import steht noch aus)'}</p>
            <div className="flex gap-2 mt-2 flex-wrap">
              <FilePick label="Eigenes Bild" accept="image/*" onFile={(file) => void upload(file, false)} />
              <FilePick label="Eigenes Shiny" accept="image/*" onFile={(file) => void upload(file, true)} />
            </div>
          </div>

          <div className="text-sm">
            <div className="flex gap-1 mb-2"><TypeBadge type={sp.type1} />{sp.type2 && <TypeBadge type={sp.type2} />}
              {(sp.is_legendary || sp.is_mythical) && <span className="text-xs text-amber-600 font-semibold ml-1">{sp.is_mythical ? 'Mysteriös' : 'Legendär'}</span>}
              {sp.is_baby && <span className="text-xs text-muted ml-1">Baby</span>}</div>
            {sp.flavor_de && <p className="italic text-muted mb-3">„{sp.flavor_de}“</p>}
            <div className="space-y-1">
              {STAT_LABEL.map(([k, label]) => (
                <div key={k} className="flex items-center gap-2">
                  <span className="w-28 text-xs text-muted">{label}</span>
                  <span className="w-8 text-right tabular text-xs">{sp.stats[k]}</span>
                  <div className="flex-1 h-2 bg-line rounded-full overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.min(100, sp.stats[k] / 1.6)}%`, background: TYPES[sp.type1]?.color }} /></div>
                </div>
              ))}
              <p className="text-xs text-muted pt-1">Basiswert-Summe (Stärke) <b className="tabular text-fg">{sp.bst}</b> · Fangrate <b className="tabular text-fg">{sp.capture_rate}</b>/255 · Größe {((sp.height_dm ?? 0) / 10).toLocaleString('de-DE')} m · Gewicht {((sp.weight_hg ?? 0) / 10).toLocaleString('de-DE')} kg</p>
            </div>
            <p className="mt-3 text-xs text-muted">Entwicklung (Stufe {sp.stage + 1})</p>
            <div className="flex flex-wrap gap-1 items-center">
              {prev && <button className="underline" onClick={() => onOpen(prev)}>{prev.name_de}</button>}
              {prev && <span className="text-muted">→</span>}
              <b>{sp.name_de}</b>
              {next.length > 0 && <span className="text-muted">→</span>}
              {next.map((n, i) => <span key={n.dex}>{i > 0 && ' / '}<button className="underline" onClick={() => onOpen(n)}>{n.name_de}</button></span>)}
              {sp.evolves_from && !prev && <span className="text-xs text-muted">(Vorstufe #{sp.evolves_from} nicht in Schwert/Schild)</span>}
            </div>
          </div>
        </div>

        <SectionTitle>Einstellungen für das Spiel</SectionTitle>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <p className="text-sm font-semibold mb-1">Rang (Seltenheit)</p>
            <select className={inputClass} value={rank} onChange={(e) => { setRank(e.target.value as Rank | ''); setSaved(false) }}>
              <option value="">Automatisch ({sp.auto_rank})</option>
              {RANKS.map((r) => <option key={r} value={r}>Rang {r} · Höchstlevel beim Fang {MAX_LEVEL[r]}</option>)}
            </select>
            <p className="text-xs text-muted mt-1">Automatisch: Legendär = S, sonst nach Stärke (E bis 304, D bis 379, C bis 469, B bis 499, A ab 500).</p>
            <label className="flex items-center gap-2 mt-3 text-sm"><input type="checkbox" checked={active} onChange={(e) => { setActive(e.target.checked); setSaved(false) }} /> Im Spiel aktiv (kann auftauchen)</label>
          </div>
          <div>
            <p className="text-sm font-semibold mb-1">Fangbar in</p>
            <div className="space-y-1">
              {TRACK_IDS.map((t) => (
                <label key={t} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={effTracks.includes(t)} onChange={() => { setTracks(effTracks.includes(t) ? effTracks.filter((x) => x !== t) : [...effTracks, t]); setSaved(false) }} />
                  <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: trackColor(t) }} />{trackLabel(t)}
                  {sp.auto_tracks.includes(t) && <span className="text-[11px] text-muted">auto</span>}
                </label>
              ))}
            </div>
            {tracks && <button className="text-xs underline text-muted mt-1" onClick={() => { setTracks(null); setSaved(false) }}>Auf Automatik zurücksetzen</button>}
          </div>
        </div>
        <p className="text-sm font-semibold mt-3 mb-1">Notiz</p>
        <textarea className={inputClass} rows={2} value={notes} onChange={(e) => { setNotes(e.target.value); setSaved(false) }} placeholder="z. B. nur zu Weihnachten, Lieblings-Pokémon …" />
        <div className="flex items-center gap-3 mt-3">
          <Button onClick={() => void save()} disabled={busy}>{busy ? 'Speichert …' : 'Speichern'}</Button>
          {saved && <span className="text-sm text-muted">Gespeichert</span>}
          <ErrorText>{error}</ErrorText>
        </div>
      </div>
    </div>
  )
}
