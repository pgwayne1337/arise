export type TierCode = '' | 'E' | 'D' | 'C' | 'B' | 'A' | 'S'

export interface Profile {
  id: string
  role: 'player' | 'admin'
  display_name: string
  primary_track_id: string | null
  active_theme_id: string
  dynamic_track_skin_enabled: boolean
  height_cm: number | null
  birth_date: string | null
  sex: 'female' | 'male' | null
  start_weight_kg: number | null
  target_weight_kg: number | null
  daily_kcal_target: number | null
}

export interface Segment { label: string; seconds: number; kind: 'warmup' | 'work' | 'rest' | 'cooldown'; exercises?: string[]; untimed?: boolean }

export type QuestRating = 'too_hard' | 'disliked'
export interface QuestFeedback { rating: QuestRating; from_rank: string; created_at: string }

export interface Quest {
  id: string
  title: string
  description: string
  quest_type: string
  est_duration_min: number
  segments_json: Segment[]
  track_xp_splits_json: Record<string, number>
  total_xp: number
  base_points: number
  bonus_multiplier: number
  recommended_track_ids: string[]
  is_custom: boolean
  /** YouTube-ID: Videotraining ohne Abschnitts-Timer */
  video_id: string | null
  assigned_to: string | null
  active: boolean
  /** Freigabe durch den GM, active folgt daraus */
  approval: 'open' | 'approved' | 'rejected'
  needs_check: boolean
  /** Letzte Bewertungen der Spielerin (nur im GM-Bereich geladen) */
  quest_feedback?: QuestFeedback[]
  /** Ab diesem Rang spielbar */
  min_tier_code: Exclude<TierCode, ''>
  weekly_category: string | null
  intensity_tier: string | null
}

export interface Track {
  id: string; category: 'base' | 'combo'; is_hidden: boolean; sort_order: number; unlock_requires: string[]
  /** Eigenes Freischalt-Level der Kombi, sonst app_config.combo_unlock_level */
  unlock_level: number | null
  /** Angriffselement (Pokémon-Typ), bestimmt fangbare Pokémon und Team-Slot */
  element: string | null; partner_dex: number | null
}
export interface TrackTier {
  track_id: string; tier_code: Exclude<TierCode, ''>; rank_order: number; min_level: number
  gate_title: string; gate_description: string; metric_type: 'manual' | 'weight_avg_7d'; reward_points: number
}
export interface TrackProgress { user_id: string; track_id: string; xp: number; current_tier_code: TierCode; unlocked_at: string | null }

export interface DailyQuest { id: string; kind: 'exercise' | 'goal'; title: string; fallback: string | null; check_source: string; target_value: number | null }
export interface DailyStatus {
  user_id: string; date: string; daily_quest_id: string | null; alt_daily_quest_id: string | null
  state: 'open' | 'done' | 'freeze' | 'paused' | 'missed'; streak_after: number
}

export interface ShopItem {
  id: string; type: 'meal' | 'reward' | 'system_item' | 'equipment'; title: string; description: string
  image_url: string | null; calories: number | null; prep_time_min: number | null; ingredients: string | null
  manual_price: number | null; system_key: string | null; active: boolean; sort_order: number
}

export type OrderStatus = 'ordered' | 'planned' | 'cooking' | 'completed' | 'cancelled'
export interface Order {
  id: string; user_id: string; item_id: string | null; points_paid: number; status: OrderStatus
  kcal_snapshot: number | null; title_snapshot: string; note: string | null; created_at: string; updated_at: string
}

export interface MealWish { id: string; user_id: string; text: string; status: 'open' | 'done'; created_at: string }

export interface AppConfig {
  timezone: string; kcal_factor: number; time_factor: number; price_rounding_step: number; xp_exponent: number
  streak_tiers_json: { minDays: number; multiplier: number }[]; multiplier_cap: number; combo_unlock_level: number
  daily_points: number; daily_xp: number; kcal_target_min: number; watch_active_kcal_factor: number; bmr_activity_factor: number
}

export interface CalorieLog { id: string; user_id: string; date: string; label: string; kcal: number; source: string; order_id: string | null }
export interface CalorieFavorite { id: string; user_id: string; label: string; kcal: number }
export interface HealthMetric { user_id: string; date: string; weight_kg: number | null; body_fat_pct: number | null; steps: number | null; active_kcal: number | null; source: string }

export interface Exercise {
  id: string; name: string; steps: string[]; mistake: string; easier: string | null
  image_urls: string[]; image_optional: boolean; custom_image_url: string | null; video_url: string | null
}
export interface ThemeAsset { theme_id: string; asset_key: string; url: string; strength: number }

export interface Mission {
  id: string; category: 'kcal' | 'training'; kind: 'kcal_streak' | 'kcal_days' | 'training_count' | 'training_minutes'
  /** {kcal} wird durch das Kalorienziel ersetzt */
  title: string; description: string; target: number; window_days: number; base_points: number; total_xp: number; sort_order: number
}
export interface ActiveMission {
  id: string; mission_id: string; progress: number; done: boolean; end_date: string; days_left: number; kcal_limit: number | null
}
