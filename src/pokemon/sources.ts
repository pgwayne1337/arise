/** Bildquellen je Pokédex-Nummer (privater Gebrauch, siehe README) */
const SPRITES = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon'
const MODELS = 'https://raw.githubusercontent.com/Pokemon-3D-api/assets/main/models/opt'

/** Hochauflösende Renderbilder (Pokémon HOME), normal und Shiny, statisch */
export const homeUrl = (dex: number, shiny = false) => `${SPRITES}/other/home/${shiny ? 'shiny/' : ''}${dex}.png`
/** Animierte GIFs aus 3D-Modellen (Pokémon Showdown), über den englischen Namen ohne Sonderzeichen */
export const aniUrl = (slug: string, shiny = false) => `https://play.pokemonshowdown.com/sprites/${shiny ? 'ani-shiny' : 'ani'}/${slug}.gif`
export const gifUrl = (dex: number, shiny = false) => `${SPRITES}/other/showdown/${shiny ? 'shiny/' : ''}${dex}.gif`
export const modelUrl = (dex: number, shiny = false) => `${MODELS}/${shiny ? 'shiny' : 'regular'}/${dex}.glb`

const cache = new Map<string, Promise<boolean>>()
/** Prüft, ob eine Datei existiert (GitHub liefert CORS-Header, HEAD reicht) */
export function exists(url: string): Promise<boolean> {
  let p = cache.get(url)
  if (!p) {
    p = fetch(url, { method: 'HEAD' }).then((r) => r.ok).catch(() => false)
    cache.set(url, p)
  }
  return p
}

/** Bild für Anzeige: importiertes/eigenes Bild, sonst HOME-Render */
export function speciesImage(sp: { dex: number; image_url: string | null; image_shiny_url: string | null }, shiny = false): string {
  return (shiny ? sp.image_shiny_url : sp.image_url) ?? homeUrl(sp.dex, shiny)
}
