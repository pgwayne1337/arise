import { useCallback } from 'react'
import { useAuth } from './auth'
import { useDeviceSetting } from './deviceSetting'
import { useGame } from './game'

/** Schlüssel in theme_assets für den Ruf eines Tracks bzw. der Basis-Form */
export const cryKey = (slot: string) => `cry_${slot}`

let current: HTMLAudioElement | null = null
export function playAudio(url: string, volume = 0.7) {
  try {
    current?.pause()
    current = new Audio(url)
    current.volume = volume
    void current.play().catch(() => {})
  } catch {
    /* Ton ist optional */
  }
}

export function useSoundSetting() {
  return useDeviceSetting('arise.sounds')
}

/**
 * Spielt den Ruf eines Pokémon ab (nur bei seltenen Momenten: Workout-Start, Workout geschafft,
 * Rang bestanden, neue Entwicklung). Ohne trackId: Hauptfokus. Fallback: Basis-Form.
 */
export function useCry() {
  const { profile } = useAuth()
  const { assets } = useGame()
  const [enabled] = useSoundSetting()
  return useCallback(
    (trackId?: string | null) => {
      if (!enabled) return
      const id = trackId ?? profile?.primary_track_id ?? null
      const url = (id && assets[cryKey(id)]) || assets[cryKey('base')]
      if (url) playAudio(url)
    },
    [enabled, assets, profile],
  )
}
