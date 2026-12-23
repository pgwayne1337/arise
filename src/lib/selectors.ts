import { levelFromXp } from '../engine/xp'
import type { Quest, Track, TrackProgress } from './types'

export function trackLevel(progress: TrackProgress[], trackId: string, exponent?: number) {
  const p = progress.find((x) => x.track_id === trackId)
  return { ...levelFromXp(p?.xp ?? 0, exponent), xp: p?.xp ?? 0, tier: p?.current_tier_code ?? '', unlocked: Boolean(p?.unlocked_at) }
}

export function isTrackUnlocked(track: Track, progress: TrackProgress[]): boolean {
  if (track.category === 'base') return true
  return Boolean(progress.find((p) => p.track_id === track.id)?.unlocked_at)
}

/** Matching-Regel aus Konzept 3.1: Basis ≥ 30 % Anteil, Kombi = beide Basis-Tracks > 0 % */
export function questMatchesTrack(quest: Quest, track: Track | undefined): boolean {
  if (!track) return true
  if (quest.recommended_track_ids?.includes(track.id)) return true
  const split = quest.track_xp_splits_json ?? {}
  const total = Object.values(split).reduce((a, b) => a + b, 0) || 1
  if (track.category === 'base') return ((split[track.id] ?? 0) / total) * 100 >= 30
  return track.unlock_requires.every((id) => (split[id] ?? 0) > 0)
}

const RANKS = 'EDCBAS'

/** Rang im Bereich (nur Anzeige, geprüft wird in der DB). Kombis: niedrigerer Rang der Basis-Bereiche. */
export function playerRankIndex(trackId: string | undefined, tracks: Track[], progress: TrackProgress[]): number {
  const track = tracks.find((t) => t.id === trackId)
  if (!track) return 0
  const base = track.category === 'combo' ? track.unlock_requires : [track.id]
  return Math.min(...base.map((id) => Math.max(0, RANKS.indexOf(progress.find((p) => p.track_id === id)?.current_tier_code || 'E'))))
}

export function isQuestUnlocked(quest: Quest, tracks: Track[], progress: TrackProgress[]): boolean {
  return quest.is_custom || playerRankIndex(quest.recommended_track_ids?.[0], tracks, progress) >= RANKS.indexOf(quest.min_tier_code ?? 'E')
}
