import { useEffect, useState } from 'react'

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'model-viewer': {
        src: string
        alt?: string
        'camera-controls'?: boolean
        'auto-rotate'?: boolean
        'touch-action'?: string
        'interaction-prompt'?: string
        'shadow-intensity'?: string
        exposure?: string
        loading?: string
        style?: Record<string, string | number>
        class?: string
      }
    }
  }
}

let loader: Promise<unknown> | null = null

/** Drehbares 3D-Modell (Google model-viewer, wird erst bei Bedarf geladen) */
export function Model3D({ src, alt, size = 220 }: { src: string; alt: string; size?: number }) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    // Draco-Decoder lokal ausliefern statt von gstatic.com laden
    // muss vor dem Laden des Moduls gesetzt sein (model-viewer liest die globale Vorgabe beim Start)
    const g = self as unknown as { ModelViewerElement?: Record<string, string> }
    g.ModelViewerElement = { ...(g.ModelViewerElement ?? {}), dracoDecoderLocation: new URL('draco/', document.baseURI).href }
    loader ??= import('@google/model-viewer')
    let alive = true
    void loader.then(() => alive && setReady(true))
    return () => { alive = false }
  }, [])
  if (!ready) return <div style={{ width: '100%', height: size }} className="flex items-center justify-center text-xs text-muted">Lade 3D …</div>
  return (
    <model-viewer src={src} alt={alt} camera-controls auto-rotate interaction-prompt="none" touch-action="pan-y" shadow-intensity="1" exposure="1.1" loading="lazy"
      style={{ width: '100%', height: size, background: 'transparent' }} />
  )
}
