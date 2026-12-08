import { describe, expect, it } from 'vitest'
import {
  buildDueItems,
  careDue,
  lastCareMap,
} from '#/lib/care'
import { makePlant } from '../helpers'

const TODAY = '2026-12-09'

describe('careDue', () => {
  it('flags overdue care and counts late days', () => {
    expect(careDue('2026-12-01', 2, TODAY)).toEqual({
      dueDate: '2026-12-03',
      due: true,
      overdueDays: 6,
    })
  })

  it('treats today as due without counting it late', () => {
    expect(careDue('2026-12-07', 2, TODAY)).toEqual({
      dueDate: '2026-12-09',
      due: true,
      overdueDays: 0,
    })
  })

  it('leaves future care alone', () => {
    expect(careDue('2026-12-08', 2, TODAY)).toEqual({
      dueDate: '2026-12-10',
      due: false,
      overdueDays: 0,
    })
  })
})

describe('lastCareMap', () => {
  it('keeps the latest event per plant and kind', () => {
    const map = lastCareMap([
      { plantId: 1, kind: 'water', lastAt: '2026-12-01' },
      { plantId: 1, kind: 'water', lastAt: '2026-12-05' },
      { plantId: 1, kind: 'fertilise', lastAt: '2026-11-20' },
    ])
    expect(map.get('1:water')).toBe('2026-12-05')
    expect(map.get('1:fertilise')).toBe('2026-11-20')
  })
})

describe('buildDueItems', () => {
  const plants = [
    makePlant({
      id: 1,
      name: 'Alpha',
      plantedAt: '2026-12-01',
      waterEveryDays: 2,
    }),
    makePlant({
      id: 2,
      name: 'Beta',
      plantedAt: '2026-11-01',
      waterEveryDays: 5,
      fertEveryWeeks: 1,
    }),
    makePlant({
      id: 3,
      name: 'Finished',
      status: 'finished',
      waterEveryDays: 1,
    }),
    makePlant({ id: 4, name: 'No schedule' }),
  ]
  const last = lastCareMap([
    { plantId: 2, kind: 'water', lastAt: '2026-12-07' },
    { plantId: 2, kind: 'fertilise', lastAt: '2026-12-01' },
  ])

  it('returns only growing, scheduled, overdue plants', () => {
    const items = buildDueItems(plants, last, TODAY)
    expect(items.map((item) => `${item.plantName}:${item.kind}`)).toEqual([
      'Alpha:water',
      'Beta:fertilise',
    ])
    expect(items[0]?.overdueDays).toBe(6)
    expect(items[1]?.overdueDays).toBe(1)
  })

  it('falls back to the planted date when there is no care history', () => {
    const items = buildDueItems([plants[0]!], new Map(), TODAY)
    expect(items[0]?.dueDate).toBe('2026-12-03')
  })
})
