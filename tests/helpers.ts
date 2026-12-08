import { EMPTY_DETAIL } from '#/lib/details'
import type { CatalogPlant, MyPlant, PlantDetail } from '#/lib/types'

export function makeDetail(overrides: Partial<PlantDetail> = {}): PlantDetail {
  return {
    ...EMPTY_DETAIL,
    commonName: 'Test plant',
    scientificName: 'Testus plantus',
    ...overrides,
  }
}

export function makeCatalogPlant(
  overrides: Partial<CatalogPlant> = {},
): CatalogPlant {
  return {
    ...makeDetail(),
    id: 1,
    slug: 'test-plant',
    goodCompanions: [],
    badCompanions: [],
    ...overrides,
  }
}

export function makePlant(overrides: Partial<MyPlant> = {}): MyPlant {
  return {
    id: 1,
    name: 'Test plant',
    catalogId: null,
    plantedAt: '2026-12-01',
    spot: '',
    indoor: null,
    isFavourite: false,
    status: 'growing',
    waterEveryDays: null,
    fertEveryWeeks: null,
    notes: '',
    hasPacketImage: false,
    details: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    catalog: null,
    ...overrides,
  }
}
