import { describe, expect, it } from 'vitest'
import { levelFromXp, splitXp, totalXpForLevel, xpForNextLevel } from './xp'
import { awardPoints, combinedMultiplier, nextStreak, streakMultiplier } from './streak'
import { autoPrice, itemPrice } from './pricing'
import { ageFromBirthDate, bmrMifflin, sevenDayAverage, weightTierTargets } from './body'

describe('xp', () => {
  it('folgt den Konzept-Beispielen', () => {
    expect(xpForNextLevel(1)).toBe(100)
    expect(xpForNextLevel(2)).toBe(263) // floor(100*2^1.4)=263 (Konzept nennt 264, gerundet)
    expect(xpForNextLevel(5)).toBe(951)
    expect(xpForNextLevel(10)).toBe(2511)
  })
  it('leitet Level aus Gesamt-XP ab', () => {
    expect(levelFromXp(0).level).toBe(1)
    expect(levelFromXp(99).level).toBe(1)
    expect(levelFromXp(100).level).toBe(2)
    expect(levelFromXp(totalXpForLevel(5)).level).toBe(5)
    expect(levelFromXp(totalXpForLevel(5) - 1).level).toBe(4)
  })
  it('verteilt XP verlustfrei', () => {
    const r = splitXp(120, { track_strength: 40, track_endurance: 40, track_weightloss: 20 })
    expect(r).toEqual({ track_strength: 48, track_endurance: 48, track_weightloss: 24 })
    const r2 = splitXp(45, { a: 45, b: 45, c: 10 })
    expect(Object.values(r2).reduce((s, v) => s + v, 0)).toBe(45)
    expect(splitXp(50, { a: 0, b: 100 })).toEqual({ b: 50 })
  })
})

describe('streak', () => {
  it('nutzt die Stufen aus dem Konzept', () => {
    expect(streakMultiplier(0)).toBe(1)
    expect(streakMultiplier(2)).toBe(1)
    expect(streakMultiplier(3)).toBe(1.1)
    expect(streakMultiplier(7)).toBe(1.25)
    expect(streakMultiplier(14)).toBe(1.5)
    expect(streakMultiplier(30)).toBe(1.75)
  })
  it('deckelt kombinierte Boni', () => {
    expect(combinedMultiplier([1.75, 2, 1.3])).toBe(2.5)
    expect(awardPoints(75, [1.1, 1.25])).toBe(103)
  })
  it('Freeze und Pause halten die Serie, Verpassen setzt zurück', () => {
    expect(nextStreak(5, 'done')).toBe(6)
    expect(nextStreak(5, 'freeze')).toBe(5)
    expect(nextStreak(5, 'paused')).toBe(5)
    expect(nextStreak(5, 'missed')).toBe(0)
  })
})

describe('pricing', () => {
  it('rechnet das Konzept-Beispiel', () => {
    expect(autoPrice(650, 30)).toBe(175)
    expect(autoPrice(800, 60)).toBe(250)
  })
  it('manueller Preis gewinnt', () => {
    expect(itemPrice({ manual_price: 150, calories: null, prep_time_min: null })).toBe(150)
  })
})

describe('body', () => {
  it('berechnet lineare Etappen', () => {
    expect(weightTierTargets(62, 52)).toEqual({ E: 62, D: 60, C: 58, B: 56, A: 54, S: 52 })
  })
  it('7-Tage-Schnitt ignoriert ältere Werte', () => {
    const avg = sevenDayAverage(
      [
        { date: '2026-12-01', weight_kg: 70 },
        { date: '2026-12-14', weight_kg: 61 },
        { date: '2026-12-19', weight_kg: 60 },
      ],
      '2026-12-19',
    )
    expect(avg).toBe(60.5)
  })
  it('Mifflin-St-Jeor', () => {
    expect(bmrMifflin(62, 165, 30, 'female')).toBe(1340)
    expect(ageFromBirthDate('1996-12-20', '2026-12-19')).toBe(29)
  })
})
