import { useEffect, useState } from 'react'
import type { Exercise } from '../lib/types'
import { Button, Modal } from './ui'

/** Zeigt Anleitung zu einer oder mehreren Übungen (bei "A / B"-Segmenten mit Umschalter) */
export function ExerciseGuide({ exercises, onClose }: { exercises: Exercise[]; onClose: () => void }) {
  const [idx, setIdx] = useState(0)
  const [frame, setFrame] = useState(0)
  const ex = exercises[idx]
  const images = ex ? (ex.custom_image_url ? [ex.custom_image_url] : ex.image_urls) : []

  // Zwei Fotos (Start-/Endposition) im Wechsel zeigen
  useEffect(() => {
    if (images.length < 2) return
    const h = setInterval(() => setFrame((f) => (f + 1) % images.length), 1200)
    return () => clearInterval(h)
  }, [images.length])

  if (!ex) return null
  return (
    <Modal open title={ex.name} onClose={onClose}>
      {exercises.length > 1 && (
        <div className="flex gap-2 mb-3">
          {exercises.map((e, i) => (
            <button key={e.id} onClick={() => { setIdx(i); setFrame(0) }}
              className={`px-3 py-1 rounded-full text-sm border ${i === idx ? 'bg-primary text-on-primary border-primary' : 'border-line'}`}>
              {e.name}
            </button>
          ))}
        </div>
      )}
      {images.length > 0 && (
        <img src={images[frame % images.length]} alt={ex.name} className="w-full max-h-56 object-contain rounded-lg bg-white mb-3" />
      )}
      <ol className="list-decimal pl-5 space-y-1 text-sm">
        {ex.steps.map((s) => <li key={s}>{s}</li>)}
      </ol>
      {ex.mistake && <p className="text-sm mt-3"><span className="font-semibold">Häufiger Fehler:</span> {ex.mistake}</p>}
      {ex.easier && <p className="text-sm mt-1"><span className="font-semibold">Leichter:</span> {ex.easier}</p>}
      {ex.video_url && (
        <a href={ex.video_url} target="_blank" rel="noreferrer" className="block text-primary font-semibold mt-3">Video ansehen</a>
      )}
      <Button className="w-full mt-4" onClick={onClose}>OK</Button>
    </Modal>
  )
}
