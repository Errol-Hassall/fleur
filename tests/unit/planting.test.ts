import { describe, expect, it } from 'vitest'
import {
  inWindow,
  plantingStatus,
  replantSuggestions,
  seasonLabel,
  windowsForHemisphere,
} from '#/lib/planting'
import { makeCatalogPlant, makePlant } from '../helpers'

describe('planting windows', () => {
  it('handles a normal month range', () => {
    const window = { start: 3, end: 6 }
    expect(inWindow(3, window)).toBe(true)
    expect(inWindow(5, window)).toBe(true)
    expect(inWindow(7, window)).toBe(false)
  })

  it('wraps a window across the year boundary', () => {
    const window = { start: 10, end: 1 }
    expect(inWindow(10, window)).toBe(true)
    expect(inWindow(12, window)).toBe(true)
    expect(inWindow(1, window)).toBe(true)
    expect(inWindow(2, window)).toBe(false)
    expect(inWindow(9, window)).toBe(false)
  })

  it('picks the hemisphere-specific window', () => {
    const detail = {
      plantingMonthsNh: [{ start: 4, end: 6 }],
      plantingMonthsSh: [{ start: 10, end: 12 }],
    }
    expect(windowsForHemisphere(detail, 'S')).toEqual([{ start: 10, end: 12 }])
    expect(windowsForHemisphere(detail, 'N')).toEqual([{ start: 4, end: 6 }])
  })

  it('labels wrapped seasons readably', () => {
    expect(
      seasonLabel([
        { start: 10, end: 1 },
        { start: 3, end: 4 },
      ]),
    ).toBe('Oct–Jan, Mar–Apr')
  })
})

describe('plantingStatus', () => {
  it('detects an in-season wrapped window', () => {
    expect(plantingStatus([{ start: 10, end: 1 }], '2026-12-09')).toBe(
      'in-season',
    )
  })

  it('detects a window starting within 30 days', () => {
    expect(plantingStatus([{ start: 1, end: 2 }], '2026-12-09')).toBe(
      'approaching',
    )
    // Jan 1 is exactly 30 days after Dec 2.
    expect(plantingStatus([{ start: 1, end: 2 }], '2026-12-02')).toBe(
      'approaching',
    )
  })

  it('stays quiet when the next window is further out', () => {
    expect(plantingStatus([{ start: 1, end: 2 }], '2026-11-30')).toBeNull()
  })
})

describe('replantSuggestions', () => {
  const tomato = makeCatalogPlant({
    id: 1,
    slug: 'tomato',
    commonName: 'Tomato',
    cycle: 'annual',
    plantingMonthsSh: [{ start: 9, end: 12 }],
  })
  const marigold = makeCatalogPlant({
    id: 2,
    slug: 'marigold',
    commonName: 'Marigold',
    cycle: 'annual',
    plantingMonthsSh: [{ start: 10, end: 1 }],
  })
  const rose = makeCatalogPlant({
    id: 3,
    slug: 'rose',
    commonName: 'Rose',
    cycle: 'perennial',
    plantingMonthsSh: [{ start: 10, end: 1 }],
  })
  const plants = [
    makePlant({
      id: 10,
      name: 'Cherry tomato',
      catalog: tomato,
      catalogId: 1,
    }),
    makePlant({
      id: 11,
      name: 'My marigold',
      catalog: marigold,
      catalogId: 2,
      isFavourite: true,
      status: 'finished',
    }),
    makePlant({
      id: 12,
      name: 'Rose bush',
      catalog: rose,
      catalogId: 3,
    }),
  ]

  it('suggests in-season annuals only, favourites first', () => {
    const suggestions = replantSuggestions(plants, 'S', '2026-12-09')
    expect(suggestions.map((item) => item.plantName)).toEqual([
      'My marigold',
      'Cherry tomato',
    ])
    expect(suggestions[0]?.favourite).toBe(true)
    expect(suggestions[0]?.finished).toBe(true)
    expect(suggestions[0]?.season).toBe('Oct–Jan')
    expect(suggestions[0]?.status).toBe('in-season')
  })

  it('marks approaching windows and orders them after in-season', () => {
    const approaching = replantSuggestions(
      [
        makePlant({
          id: 20,
          name: 'Aster',
          catalog: makeCatalogPlant({
            id: 4,
            slug: 'aster',
            commonName: 'Aster',
            cycle: 'annual',
            plantingMonthsSh: [{ start: 1, end: 3 }],
          }),
        }),
        makePlant({
          id: 21,
          name: 'Tomato',
          catalog: tomato,
        }),
      ],
      'S',
      '2026-12-09',
    )
    expect(approaching.map((item) => item.status)).toEqual([
      'in-season',
      'approaching',
    ])
  })
})
