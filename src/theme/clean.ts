import type { ThemePack } from './types'

// Theme C: Clean Sport (neutraler Fallback)
export const cleanSport: ThemePack = {
  id: 'clean_sport',
  name: 'Clean Sport',
  mode: 'light',
  colors: { bg: '#F8FAFC', surface: '#FFFFFF', primary: '#10B981', accent: '#1E293B', text: '#1E293B', muted: '#64748B', border: '#E2E8F0', onPrimary: '#FFFFFF' },
  radius: { card: '0.75rem', button: '0.75rem' },
  fonts: { display: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif", body: "'Inter', system-ui, sans-serif", mono: "ui-monospace, monospace" },
  dict: {
    tab_home: 'Heute', tab_quests: 'Einheiten', tab_progress: 'Ziele', tab_shop: 'Prämien', tab_body: 'Körper',
    profile_title: 'Trainingsprofil', currency: 'Punkte', currency_short: 'P', quest: 'Einheit', quests: 'Einheiten',
    quest_start: 'Einheit starten', daily: 'Tägliches Mindestziel', missions: 'Wochenziele', streak: 'Serie', streak_freeze: 'Ruhetags-Joker',
    tier: 'Stufe', boss_gate: 'Meilenstein-Test', boss_gate_pass: 'Meilenstein bestanden', shop: 'Prämien-Shop',
    inventory: 'Ausrüstung & Items', game_master: 'Coach', achievement: 'Abzeichen', hidden_track: '???',
    unlock_reveal: 'Neues Hybrid-Ziel freigeschaltet', level_up: 'Level-Up',
  },
  tracks: {
    track_strength: { name: 'Krafttraining', subtitle: 'Kraft' },
    track_endurance: { name: 'Cardio', subtitle: 'Ausdauer' },
    track_weightloss: { name: 'Abnehmen', subtitle: 'Körperziel' },
    combo_str_end: { name: 'Hybrid-Athletin', subtitle: 'Kraft + Ausdauer' },
    combo_str_wt: { name: 'Body Recomp', subtitle: 'Kraft + Abnehmen' },
    combo_end_wt: { name: 'Ausdauer-Shape', subtitle: 'Ausdauer + Abnehmen' },
  },
  baseLabel: 'Training',
  trackSkins: {
    track_strength: { label: 'Kraft', mode: 'light', colors: { primary: '#4F46E5' } },
    track_endurance: { label: 'Cardio', mode: 'light', colors: { primary: '#10B981' } },
    track_weightloss: { label: 'Abnehmen', mode: 'light', colors: { primary: '#0D9488' } },
    combo_str_end: { label: 'Hybrid', mode: 'light', colors: { primary: '#7C3AED' } },
    combo_str_wt: { label: 'Recomp', mode: 'light', colors: { primary: '#0891B2' } },
    combo_end_wt: { label: 'Ausdauer-Shape', mode: 'light', colors: { primary: '#059669' } },
  },
  tierNames: { '': 'Keine Stufe', E: 'Stufe E', D: 'Stufe D', C: 'Stufe C', B: 'Stufe B', A: 'Stufe A', S: 'Stufe S' },
}
