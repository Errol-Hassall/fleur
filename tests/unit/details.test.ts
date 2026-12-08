import { describe, expect, it } from 'vitest'
import { mergeDetail } from '#/lib/details'
import { makeDetail } from '../helpers'

describe('mergeDetail', () => {
  it('returns null when both sides are missing', () => {
    expect(mergeDetail(null, null)).toBeNull()
  })

  it('fills catalog gaps from runtime detail', () => {
    const catalog = makeDetail({ waterEveryDays: null, soil: null })
    const runtime = makeDetail({
      waterEveryDays: 3,
      soil: 'Sandy',
      commonName: 'Runtime name',
    })
    const merged = mergeDetail(catalog, runtime)
    expect(merged?.waterEveryDays).toBe(3)
    expect(merged?.soil).toBe('Sandy')
    // Catalog identity wins ties.
    expect(merged?.commonName).toBe('Test plant')
  })

  it('does not let runtime guesses overwrite catalog values', () => {
    const catalog = makeDetail({ waterEveryDays: 2, soil: 'Loam' })
    const runtime = makeDetail({ waterEveryDays: 9, soil: 'Clay' })
    const merged = mergeDetail(catalog, runtime)
    expect(merged?.waterEveryDays).toBe(2)
    expect(merged?.soil).toBe('Loam')
  })

  it('fills empty arrays but keeps populated ones', () => {
    const catalog = makeDetail({ attracts: [], propagation: ['Seed'] })
    const runtime = makeDetail({ attracts: ['Bees'], propagation: ['Cutting'] })
    const merged = mergeDetail(catalog, runtime)
    expect(merged?.attracts).toEqual(['Bees'])
    expect(merged?.propagation).toEqual(['Seed'])
  })

  it('never downgrades an explicit poisonous value to safe', () => {
    const catalog = makeDetail({
      poisonousToHumans: false,
      poisonousToPets: false,
    })
    const runtime = makeDetail({
      poisonousToHumans: true,
      poisonousToPets: false,
    })
    const merged = mergeDetail(catalog, runtime)
    expect(merged?.poisonousToHumans).toBe(true)
    expect(merged?.poisonousToPets).toBe(false)
  })

  it('keeps unknown as unknown when no source states safety', () => {
    const catalog = makeDetail({
      poisonousToHumans: null,
      poisonousToPets: null,
    })
    const runtime = makeDetail({
      poisonousToHumans: null,
      poisonousToPets: null,
    })
    const merged = mergeDetail(catalog, runtime)
    expect(merged?.poisonousToHumans).toBeNull()
    expect(merged?.poisonousToPets).toBeNull()
  })

  it('returns runtime detail alone when there is no catalog match', () => {
    const runtime = makeDetail({
      commonName: 'Custom',
      poisonousToHumans: true,
    })
    expect(mergeDetail(null, runtime)).toEqual(runtime)
  })
})
