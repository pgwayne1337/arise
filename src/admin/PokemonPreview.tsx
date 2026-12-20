import { useEffect, useState } from 'react'
import { Card } from '../components/ui'
import { Model3D } from '../pokemon/Model3D'
import { exists, gifUrl, modelUrl } from '../pokemon/sources'

// Vorschau-Auswahl: Evoli-Familie, Beispiele aus Plan v3.0, einige Legendäre. Wird später durch die Pokémon-Datenbank ersetzt.
const PREVIEW: { dex: number; name: string; group: string }[] = [
  ...[[133, 'Evoli'], [136, 'Flamara'], [135, 'Blitza'], [196, 'Psiana'], [197, 'Nachtara'], [470, 'Folipurba'], [471, 'Glaziola'], [134, 'Aquana'], [700, 'Feelinara']]
    .map(([dex, name]) => ({ dex: dex as number, name: name as string, group: 'Evoli-Familie' })),
  ...[[1, 'Bisasam'], [43, 'Myrapla'], [69, 'Knofensa'], [872, 'Snomnom'], [123, 'Sichlor'], [58, 'Fukano']]
    .map(([dex, name]) => ({ dex: dex as number, name: name as string, group: 'Kraft (Feuer schlägt)' })),
  ...[[7, 'Schiggy'], [54, 'Enton'], [129, 'Karpador'], [16, 'Taubsi'], [661, 'Dartiri']]
    .map(([dex, name]) => ({ dex: dex as number, name: name as string, group: 'Ausdauer (Elektro schlägt)' })),
  ...[[66, 'Machollo'], [447, 'Riolu'], [29, 'Nidoran♀'], [32, 'Nidoran♂'], [23, 'Rettan'], [92, 'Nebulak']]
    .map(([dex, name]) => ({ dex: dex as number, name: name as string, group: 'Abnehmen (Psycho schlägt)' })),
  ...[[144, 'Arktos'], [145, 'Zapdos'], [146, 'Lavados'], [150, 'Mewtu']]
    .map(([dex, name]) => ({ dex: dex as number, name: name as string, group: 'Legendär (Rang S)' })),
]

function PreviewCard({ dex, name }: { dex: number; name: string }) {
  const [shiny, setShiny] = useState(false)
  const [has, setHas] = useState<{ model: boolean; shinyModel: boolean } | null>(null)
  useEffect(() => {
    void Promise.all([exists(modelUrl(dex)), exists(modelUrl(dex, true))]).then(([model, shinyModel]) => setHas({ model, shinyModel }))
  }, [dex])
  const show3d = has && (shiny ? has.shinyModel : has.model)

  return (
    <Card>
      <div className="flex justify-between items-baseline">
        <p className="font-semibold">{name}</p>
        <span className="text-xs text-muted tabular">#{dex}</span>
      </div>
      <div className="flex gap-1 mt-2">
        {[false, true].map((s) => (
          <button key={String(s)} onClick={() => setShiny(s)}
            className={`px-3 py-1 rounded-full text-xs border ${shiny === s ? 'bg-primary text-on-primary border-primary' : 'border-line'}`}>
            {s ? 'Shiny' : 'Normal'}
          </button>
        ))}
      </div>
      <div className="mt-2 rounded-lg bg-bg">
        {!has ? <div className="h-[220px] flex items-center justify-center text-xs text-muted">Prüfe …</div>
          : show3d ? <Model3D key={`${dex}-${shiny}`} src={modelUrl(dex, shiny)} alt={name} />
          : <div className="h-[220px] flex items-center justify-center text-xs text-muted text-center px-4">Kein {shiny ? 'Shiny-' : ''}3D-Modell vorhanden</div>}
      </div>
      <div className="flex items-center gap-3 mt-2">
        <img src={gifUrl(dex, shiny)} alt={`${name} GIF`} className="h-20 w-20 object-contain" style={{ imageRendering: 'pixelated' }} />
        <div className="text-xs text-muted">
          <p>GIF {shiny ? '(Shiny)' : ''}</p>
          {has && <p>3D normal: {has.model ? 'ja' : 'nein'} · 3D Shiny: {has.shinyModel ? 'ja' : 'nein'}</p>}
        </div>
      </div>
    </Card>
  )
}

/** Vorschau: 3D-Modelle und GIFs nebeneinander, um die Quellen zu beurteilen */
export function PokemonPreview() {
  const groups = [...new Set(PREVIEW.map((p) => p.group))]
  return (
    <div>
      <p className="text-sm text-muted mb-3">
        3D-Modelle lassen sich mit Maus oder Finger drehen und zoomen. Quellen: 3D von Pokemon-3D-api (Fan-Modelle), GIFs aus dem PokeAPI-Archiv.
      </p>
      {groups.map((g) => (
        <div key={g} className="mb-4">
          <h3 className="font-display font-bold mb-2">{g}</h3>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {PREVIEW.filter((p) => p.group === g).map((p) => <PreviewCard key={p.dex} dex={p.dex} name={p.name} />)}
          </div>
        </div>
      ))}
    </div>
  )
}
