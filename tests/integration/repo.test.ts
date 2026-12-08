import { afterAll, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dataDir = mkdtempSync(join(tmpdir(), 'fleur-repo-'))
process.env.DATABASE_PATH = join(dataDir, 'fleur.db')

import { closeDb, getDb } from '#/server/db'
import {
  addCareEvent,
  addPhoto,
  countCatalog,
  createPlant,
  getApiUsage,
  getCatalogById,
  getCatalogBySlug,
  getEnrichment,
  getGarden,
  getPacketPhoto,
  getPhoto,
  getPlant,
  lastCareEvents,
  listCareEvents,
  listCatalog,
  listPhotos,
  listPlants,
  saveGarden,
  setPacketPhoto,
  tryConsumeApiUsage,
  updatePlant,
  upsertEnrichment,
} from '#/server/repo'
import { makeDetail } from '../helpers'

afterAll(() => {
  closeDb()
  rmSync(dataDir, { recursive: true, force: true })
})

describe('catalog seeding', () => {
  it('seeds a full beginner catalog from an empty database', () => {
    expect(getDb()).toBeTruthy()
    expect(countCatalog()).toBeGreaterThanOrEqual(30)
    const tomato = getCatalogBySlug('tomato')
    expect(tomato?.commonName).toBe('Tomato')
    expect(tomato?.scientificName).toBe('Solanum lycopersicum')
    expect(tomato?.waterEveryDays).toBe(2)
    expect(tomato?.poisonousToPets).toBe(true)
    expect(tomato?.goodCompanions.length).toBeGreaterThan(0)
    expect(tomato?.plantingMonthsSh.length).toBeGreaterThan(0)
  })

  it('seeds idempotently when the database is reopened', () => {
    const before = countCatalog()
    closeDb()
    getDb()
    expect(countCatalog()).toBe(before)
  })

  it('keeps catalog rows stable and readable at runtime', () => {
    const catalog = listCatalog()
    expect(new Set(catalog.map((plant) => plant.slug)).size).toBe(
      catalog.length,
    )
  })
})

describe('garden', () => {
  it('starts empty and persists a single row', () => {
    expect(getGarden()).toBeNull()
    saveGarden({
      country: 'AU',
      name: 'Test garden',
      locationLabel: 'Back yard, Adelaide',
      minWinterTempC: -7.5,
      zoneLabel: 'Moderate frost (−10 to −5°C)',
    })
    expect(getGarden()).toMatchObject({
      country: 'AU',
      name: 'Test garden',
      minWinterTempC: -7.5,
    })
  })

  it('updates the existing row instead of adding another', () => {
    saveGarden({
      country: 'AU',
      name: 'Renamed garden',
      locationLabel: '',
      minWinterTempC: 2,
      zoneLabel: 'Frost-free (no regular frost)',
    })
    const row = getDb()
      .prepare('SELECT COUNT(*) AS count FROM garden')
      .get() as { count: number }
    expect(row.count).toBe(1)
    expect(getGarden()?.name).toBe('Renamed garden')
  })
})

describe('plants and care', () => {
  let plantId = 0
  const tomatoId = getCatalogBySlug('tomato')?.id ?? 0

  it('creates a catalog plant and joins its profile', () => {
    const plant = createPlant({
      name: 'Patio tomato',
      catalogId: tomatoId,
      plantedAt: '2026-12-01',
      spot: 'Balcony',
      indoor: false,
      isFavourite: true,
      waterEveryDays: 2,
      fertEveryWeeks: 3,
      notes: 'Cherry variety',
      details: null,
    })
    plantId = plant.id
    expect(plant.hasPacketImage).toBe(false)
    expect(plant.catalog?.slug).toBe('tomato')
    expect(getCatalogById(tomatoId)?.commonName).toBe('Tomato')
  })

  it('creates a manual plant with its own detail payload', () => {
    const plant = createPlant({
      name: 'Mystery mint',
      catalogId: null,
      plantedAt: '2026-12-02',
      spot: '',
      indoor: false,
      isFavourite: false,
      waterEveryDays: 2,
      fertEveryWeeks: 6,
      notes: '',
      details: makeDetail({ commonName: 'Mystery mint', minTempC: null }),
    })
    expect(plant.details?.commonName).toBe('Mystery mint')
    expect(plant.catalog).toBeNull()
    expect(plant.indoor).toBe(false)
    expect(plant.waterEveryDays).toBe(2)
    expect(plant.fertEveryWeeks).toBe(6)
  })

  it('updates editable fields', () => {
    const updated = updatePlant({
      id: plantId,
      name: 'Balcony tomato',
      status: 'finished',
      indoor: null,
      isFavourite: false,
      waterEveryDays: null,
    })
    expect(updated.name).toBe('Balcony tomato')
    expect(updated.status).toBe('finished')
    expect(updated.indoor).toBeNull()
    expect(updated.waterEveryDays).toBeNull()
  })

  it('logs care events newest-first and keeps the latest per kind', () => {
    addCareEvent({
      plantId,
      kind: 'water',
      at: '2026-12-03',
      note: 'Deep soak',
    })
    addCareEvent({
      plantId,
      kind: 'water',
      at: '2026-12-07',
      note: '',
    })
    addCareEvent({
      plantId,
      kind: 'fertilise',
      at: '2026-12-05',
      note: 'Tomato food',
    })
    const events = listCareEvents(plantId)
    expect(events.map((event) => event.at)).toEqual([
      '2026-12-07',
      '2026-12-05',
      '2026-12-03',
    ])
    const latest = lastCareEvents().filter(
      (event) => event.plantId === plantId,
    )
    expect(latest.find((event) => event.kind === 'water')?.lastAt).toBe(
      '2026-12-07',
    )
    expect(latest.find((event) => event.kind === 'fertilise')?.lastAt).toBe(
      '2026-12-05',
    )
  })

  it('lists plants newest-first with joined catalogs', () => {
    const plants = listPlants()
    expect(plants.map((plant) => plant.name)).toContain('Balcony tomato')
    expect(plants[0]?.name).toBe('Mystery mint')
    expect(plants[0]?.waterEveryDays).toBe(2)
    expect(plants[0]?.indoor).toBe(false)
  })

  it('returns null for missing plants', () => {
    expect(getPlant(99999)).toBeNull()
  })
})

describe('photos', () => {
  let plantId = 0
  const bytesA = new Uint8Array([137, 80, 78, 71, 1, 2, 3])
  const bytesB = new Uint8Array([255, 216, 255, 4, 5, 6])

  it('stores a progress photo and its metadata', () => {
    const plant = listPlants()[0]
    if (!plant) throw new Error('Expected a seeded test plant')
    plantId = plant.id
    const photoId = addPhoto({
      plantId,
      takenAt: '2026-12-09',
      caption: 'First true leaves',
      contentType: 'image/png',
      data: bytesA,
    })
    const [photo] = listPhotos(plantId)
    expect(photo?.id).toBe(photoId)
    expect(photo?.caption).toBe('First true leaves')
    expect(photo?.takenAt).toBe('2026-12-09')
  })

  it('round-trips photo bytes and survives a database reopen', () => {
    const [photo] = listPhotos(plantId)
    if (!photo) throw new Error('Expected a photo')
    expect(Array.from(getPhoto(photo.id)?.data ?? [])).toEqual(
      Array.from(bytesA),
    )
    closeDb()
    getDb()
    expect(Array.from(getPhoto(photo.id)?.data ?? [])).toEqual(
      Array.from(bytesA),
    )
  })

  it('stores and replaces one packet photo per plant', () => {
    expect(getPacketPhoto(plantId)).toBeNull()
    setPacketPhoto(plantId, 'image/png', bytesA)
    expect(getPacketPhoto(plantId)?.contentType).toBe('image/png')
    expect(Array.from(getPacketPhoto(plantId)?.data ?? [])).toEqual(
      Array.from(bytesA),
    )
    setPacketPhoto(plantId, 'image/jpeg', bytesB)
    expect(getPacketPhoto(plantId)?.contentType).toBe('image/jpeg')
    expect(Array.from(getPacketPhoto(plantId)?.data ?? [])).toEqual(
      Array.from(bytesB),
    )
    expect(getPlant(plantId)?.hasPacketImage).toBe(true)
  })
})

describe('enrichment cache', () => {
  it('upserts and reads merged detail with provenance', () => {
    const detail = makeDetail({ commonName: 'Cached plant' })
    upsertEnrichment({
      queryKey: 'cached plant',
      commonName: 'Cached plant',
      scientificName: 'Cachedus plantus',
      gbifKey: 123,
      alaGuid: 'guid-1',
      perenualId: 42,
      draft: detail,
      sourceMeta: { identity: 'GBIF', care: 'Perenual' },
      fetchedAt: '2026-12-09T00:00:00.000Z',
    })
    const cached = getEnrichment('cached plant')
    expect(cached?.draft.commonName).toBe('Cached plant')
    expect(cached?.gbifKey).toBe(123)
    expect(cached?.sourceMeta.care).toBe('Perenual')
  })

  it('updates an existing cache entry in place', () => {
    upsertEnrichment({
      queryKey: 'cached plant',
      commonName: 'Cached plant',
      scientificName: 'Cachedus plantus',
      gbifKey: 456,
      alaGuid: null,
      perenualId: null,
      draft: makeDetail({ commonName: 'Cached plant', waterEveryDays: 7 }),
      sourceMeta: { care: 'Catalog' },
      fetchedAt: '2026-12-10T00:00:00.000Z',
    })
    const cached = getEnrichment('cached plant')
    expect(cached?.gbifKey).toBe(456)
    expect(cached?.draft.waterEveryDays).toBe(7)
  })
})

describe('api usage budget', () => {
  it('stops at the configured limit instead of burning requests', () => {
    expect(tryConsumeApiUsage('test-source', '2026-12-09', 2)).toBe('ok')
    expect(tryConsumeApiUsage('test-source', '2026-12-09', 2)).toBe('ok')
    expect(tryConsumeApiUsage('test-source', '2026-12-09', 2)).toBe(
      'exhausted',
    )
    expect(getApiUsage('test-source', '2026-12-09')).toBe(2)
  })
})
