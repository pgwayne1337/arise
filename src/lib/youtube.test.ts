import { describe, expect, it } from 'vitest'
import { youtubeId } from './youtube'

describe('youtubeId', () => {
  it('erkennt die üblichen Links', () => {
    for (const u of ['https://www.youtube.com/watch?v=UAOVEEKYTEA', 'https://m.youtube.com/watch?app=desktop&v=UAOVEEKYTEA&t=5s', 'https://youtu.be/UAOVEEKYTEA?si=abc',
      ' https://www.youtube.com/shorts/UAOVEEKYTEA ', 'https://www.youtube.com/embed/UAOVEEKYTEA']) expect(youtubeId(u)).toBe('UAOVEEKYTEA')
  })
  it('lehnt anderes ab', () => {
    for (const u of ['', 'https://www.youtube.com/@AsanaRebel', 'https://example.com/watch?v=UAOVEEKYTEA', 'https://youtu.be/kurz']) expect(youtubeId(u)).toBeNull()
  })
})
