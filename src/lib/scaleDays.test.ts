import { describe, expect, it } from 'vitest'
import { missingScaleDays } from './scaleDays'

describe('missingScaleDays', () => {
  it('nimmt die erste Messung je Tag in deutscher Zeit und rundet', () => {
    expect(missingScaleDays([
      { startDate: '2026-12-24T18:00:00Z', value: 81 },
      { startDate: '2026-12-24T06:00:00Z', value: 80.449 },
      { startDate: '2026-12-24T23:30:00Z', value: 79.96 }, // in Berlin schon der 25.
    ], [])).toEqual([{ date: '2026-12-24', weight_kg: 80.4 }, { date: '2026-12-25', weight_kg: 80 }])
  })
  it('lässt vorhandene Tage stehen, füllt Tage ohne Gewicht', () => {
    const r = [{ startDate: '2026-12-24T06:00:00Z', value: 80 }, { startDate: '2026-12-25T06:00:00Z', value: 79 }]
    expect(missingScaleDays(r, [{ date: '2026-12-24', weight_kg: 82, source: 'manual' }, { date: '2026-12-25', weight_kg: null, source: 'manual' }])).toEqual([{ date: '2026-12-25', weight_kg: 79 }])
  })
  it('ignoriert unplausible Werte', () => {
    expect(missingScaleDays([{ startDate: '2026-12-24T06:00:00Z', value: 4.2 }], [])).toEqual([])
  })
})
