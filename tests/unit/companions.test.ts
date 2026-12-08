import { describe, expect, it } from 'vitest'
import {
  badCompanionWarnings,
  resolveCompanions,
} from '#/lib/companions'
import { makeCatalogPlant, makePlant } from '../helpers'

describe('resolveCompanions', () => {
  it('uses catalog display names and falls back to a readable slug', () => {
    const refs = resolveCompanions(
      ['tomato', 'sweet-corn'],
      new Map([['tomato', { commonName: 'Tomato' }]]),
    )
    expect(refs).toEqual([
      { slug: 'tomato', name: 'Tomato' },
      { slug: 'sweet-corn', name: 'Sweet corn' },
    ])
  })
})

describe('badCompanionWarnings', () => {
  const tomato = makeCatalogPlant({
    id: 1,
    slug: 'tomato',
    commonName: 'Tomato',
    badCompanions: ['potato'],
  })
  const potato = makeCatalogPlant({
    id: 2,
    slug: 'potato',
    commonName: 'Potato',
    badCompanions: [],
  })
  const mint = makeCatalogPlant({
    id: 3,
    slug: 'mint',
    commonName: 'Mint',
    badCompanions: [],
  })

  it('flags a conflict from either side, including manual names', () => {
    const warnings = badCompanionWarnings([
      makePlant({ id: 1, name: 'Front tomato', catalog: tomato }),
      makePlant({ id: 2, name: 'Back potato', catalog: potato }),
      makePlant({ id: 3, name: 'Mint pot', catalog: mint }),
    ])
    expect(warnings).toHaveLength(2)
    expect(warnings[0]?.plantName).toBe('Front tomato')
    expect(warnings[0]?.companions).toEqual(['Back potato'])
    expect(warnings[1]?.plantName).toBe('Back potato')
    expect(warnings[1]?.companions).toEqual(['Front tomato'])
    expect(warnings[0]?.message).toContain("don't grow well together")
  })

  it('ignores uncatalogued plants', () => {
    expect(
      badCompanionWarnings([
        makePlant({ id: 1, name: 'Mystery', catalog: null }),
        makePlant({ id: 2, name: 'Tomato', catalog: tomato }),
      ]),
    ).toEqual([])
  })
})
