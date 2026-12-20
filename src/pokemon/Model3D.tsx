import { useEffect, useRef, useState } from 'react'

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'model-viewer': {
        ref?: React.Ref<HTMLElement>
        src: string
        alt?: string
        'camera-controls'?: boolean
        'auto-rotate'?: boolean
        autoplay?: boolean
        'animation-name'?: string
        'touch-action'?: string
        'interaction-prompt'?: string
        'shadow-intensity'?: string
        exposure?: string
        loading?: string
        style?: Record<string, string | number>
      }
    }
  }
}

let loader: Promise<unknown> | null = null

/** Bevorzugt eine Ruhe-Animation (idle/wait), sonst die erste */
function pickIdle(names: string[]): string | undefined {
  return names.find((n) => /wait.*loop|idle|wait/i.test(n)) ?? names[0]
}

/** Drehbares 3D-Modell (Google model-viewer, wird erst bei Bedarf geladen). Spielt vorhandene Animationen ab. */
export function Model3D({ src, alt, size = 220, chooser = false }: { src: string; alt: string; size?: number; chooser?: boolean }) {
  const [ready, setReady] = useState(false)
  const [anims, setAnims] = useState<string[]>([])
  const [anim, setAnim] = useState<string | undefined>()
  const ref = useRef<HTMLElement>(null)

  useEffect(() => {
    // muss vor dem Laden des Moduls gesetzt sein (model-viewer liest die globale Vorgabe beim Start)
    const g = self as unknown as { ModelViewerElement?: Record<string, string> }
    g.ModelViewerElement = { ...(g.ModelViewerElement ?? {}), dracoDecoderLocation: new URL('draco/', document.baseURI).href }
    loader ??= import('@google/model-viewer')
    let alive = true
    void loader.then(() => alive && setReady(true))
    return () => { alive = false }
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onLoad = () => {
      const names = (el as unknown as { availableAnimations: string[] }).availableAnimations ?? []
      setAnims(names)
      setAnim(pickIdle(names))
    }
    el.addEventListener('load', onLoad)
    return () => el.removeEventListener('load', onLoad)
  }, [ready, src])

  if (!ready) return <div style={{ width: '100%', height: size }} className="flex items-center justify-center text-xs text-muted">Lade 3D …</div>
  return (
    <div>
      <model-viewer ref={ref} src={src} alt={alt} camera-controls auto-rotate={anims.length === 0} autoplay={anims.length > 0} animation-name={anim}
        interaction-prompt="none" touch-action="pan-y" shadow-intensity="1" exposure="1.1" loading="lazy"
        style={{ width: '100%', height: size, background: 'transparent' }} />
      {chooser && (
        <p className="text-xs text-muted px-2 pb-2">
          {anims.length === 0 ? 'Keine Animation im Modell' : (
            <>Animation ({anims.length}):{' '}
              <select className="max-w-[70%] bg-surface border border-line rounded px-1" value={anim} onChange={(e) => setAnim(e.target.value)}>
                {anims.map((a) => <option key={a} value={a}>{a.replace(/^.*\|/, '')}</option>)}
              </select>
            </>
          )}
        </p>
      )}
    </div>
  )
}
