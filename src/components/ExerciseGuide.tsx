import { useEffect, useState } from 'react'
import type { Exercise } from '../lib/types'
import { Button, Modal } from './ui'

/** Anleitung zu einer oder mehreren Übungen (bei "A / B"-Segmenten mit Umschalter) */
export function ExerciseBody({ exercises, compact = false }: { exercises: Exercise[]; compact?: boolean }) {
  const [idx, setIdx] = useState(0)
  const [frame, setFrame] = useState(0)
  const ex = exercises[Math.min(idx, exercises.length - 1)]
  const images = ex ? (ex.custom_image_url ? [ex.custom_image_url] : ex.image_urls) : []
  const key = exercises.map((e) => e.id).join(',')

  // Alle Fotos des Abschnitts vorladen, damit beim Wechsel nie das alte Bild stehen bleibt
  useEffect(() => {
    for (const e of exercises) for (const url of e.custom_image_url ? [e.custom_image_url] : e.image_urls) new Image().src = url
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  // Neues Segment: zurück auf die erste Übung
  useEffect(() => {
    setIdx(0)
    setFrame(0)
  }, [key])

  // Zwei Fotos (Start-/Endposition) im Wechsel zeigen
  useEffect(() => {
    if (images.length < 2) return
    const h = setInterval(() => setFrame((f) => (f + 1) % images.length), 1200)
    return () => clearInterval(h)
  }, [images.length])

  if (!ex) return null
  return (
    <div className="text-left">
      {exercises.length > 1 && (
        <div className="flex flex-wrap gap-2 mb-2">
          {exercises.map((e, i) => (
            <button key={e.id} onClick={() => { setIdx(i); setFrame(0) }}
              className={`px-3 py-1 rounded-full text-xs border ${i === idx ? 'bg-primary text-on-primary border-primary' : 'border-line'}`}>
              {e.name}
            </button>
          ))}
        </div>
      )}
      {images.length > 0 && (
        <img key={images[frame % images.length]} src={images[frame % images.length]} alt={ex.name}
          className={`w-full object-contain rounded-lg bg-white mb-2 ${compact ? 'max-h-[28vh]' : 'max-h-56'}`} />
      )}
      <ol className={`list-decimal pl-5 space-y-0.5 ${compact ? 'text-sm' : 'text-sm'}`}>
        {ex.steps.map((s) => <li key={s}>{s}</li>)}
      </ol>
      {ex.mistake && <p className="text-xs mt-2 text-muted"><span className="font-semibold">Achtung:</span> {ex.mistake}</p>}
      {ex.easier && <p className="text-xs mt-1 text-muted"><span className="font-semibold">Leichter:</span> {ex.easier}</p>}
      {ex.video_url && (
        <a href={ex.video_url} target="_blank" rel="noreferrer" className="inline-block text-primary font-semibold mt-2 text-sm">Video ansehen</a>
      )}
    </div>
  )
}

export function ExerciseGuide({ exercises, onClose }: { exercises: Exercise[]; onClose: () => void }) {
  if (exercises.length === 0) return null
  return (
    <Modal open title={exercises.map((e) => e.name).join(' / ')} onClose={onClose}>
      <ExerciseBody exercises={exercises} />
      <Button className="w-full mt-4" onClick={onClose}>OK</Button>
    </Modal>
  )
}
