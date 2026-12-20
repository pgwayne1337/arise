import { useEffect, useState } from 'react'
import { Card } from '../components/ui'
import { Model3D } from '../pokemon/Model3D'
import { aniUrl, exists, gifUrl, homeUrl, modelUrl } from '../pokemon/sources'

const SLUG: Record<number, string> = { 133: 'eevee', 134: 'vaporeon', 135: 'jolteon', 136: 'flareon', 196: 'espeon', 197: 'umbreon', 470: 'leafeon', 471: 'glaceon', 700: 'sylveon', 1: 'bulbasaur', 43: 'oddish', 69: 'bellsprout', 123: 'scyther', 872: 'snom', 58: 'growlithe', 7: 'squirtle', 54: 'psyduck', 129: 'magikarp', 16: 'pidgey', 661: 'fletchling', 66: 'machop', 447: 'riolu', 29: 'nidoranf', 32: 'nidoranm', 23: 'ekans', 92: 'gastly', 144: 'articuno', 145: 'zapdos', 146: 'moltres', 150: 'mewtwo' }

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
          : show3d ? <Model3D key={`${dex}-${shiny}`} src={modelUrl(dex, shiny)} alt={name} chooser />
          : <div className="h-[220px] flex items-center justify-center text-xs text-muted text-center px-4">Kein {shiny ? 'Shiny-' : ''}3D-Modell vorhanden</div>}
      </div>
      <div className="grid grid-cols-3 gap-2 mt-2 text-center text-xs text-muted">
        <Alt src={aniUrl(SLUG[dex] ?? '', shiny)} label="3D-GIF" />
        <Alt src={homeUrl(dex, shiny)} label="HOME-Bild" />
        <Alt src={gifUrl(dex, shiny)} label="Pixel-GIF" pixel />
      </div>
      {has && <p className="text-xs text-muted mt-1">3D-Modell normal: {has.model ? 'ja' : 'nein'} · Shiny: {has.shinyModel ? 'ja' : 'nein'}</p>}
    </Card>
  )
}

function Alt({ src, label, pixel = false }: { src: string; label: string; pixel?: boolean }) {
  const [failed, setFailed] = useState(false)
  return (
    <div>
      {failed ? <div className="h-20 flex items-center justify-center">fehlt</div>
        : <img src={src} alt={label} onError={() => setFailed(true)} className="h-20 w-full object-contain" style={pixel ? { imageRendering: 'pixelated' } : undefined} />}
      <p>{label}</p>
    </div>
  )
}

/** Vorschau: 3D-Modelle und GIFs nebeneinander, um die Quellen zu beurteilen */
export function PokemonPreview() {
  const groups = [...new Set(PREVIEW.map((p) => p.group))]
  return (
    <div>
      <p className="text-sm text-muted mb-3">
        3D-Modelle lassen sich mit Maus oder Finger drehen und zoomen; vorhandene Animationen laufen automatisch und sind wählbar. Darunter drei mögliche Ersatzbilder: animiertes 3D-GIF (Pokémon Showdown), hochauflösendes Standbild (Pokémon HOME) und Pixel-GIF.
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
