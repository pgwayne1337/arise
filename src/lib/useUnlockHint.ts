import { useTheme } from '../theme/ThemeProvider'
import { useGame } from './game'
import type { Track } from './types'

/** Freischaltung einer Kombi als Text, z. B. "Level 3 in Kraft und Core" */
export function useUnlockHint() {
  const { config } = useGame()
  const { trackName } = useTheme()
  return (track: Track) => `Level ${track.unlock_level ?? config?.combo_unlock_level ?? 3} in ${track.unlock_requires.map(trackName).join(' und ')}`
}
