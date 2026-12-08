import { describe, expect, it } from 'vitest'
import {
  careEventSchema,
  enrichSchema,
  gardenInputSchema,
  packetPhotoSchema,
  photoCreateSchema,
  plantCreateSchema,
  plantDetailSchema,
} from '#/server/schemas'
import { makeDetail } from '../helpers'

const validGarden = {
  country: 'AU',
  name: 'My garden',
  locationLabel: 'Back yard',
  zoneBandId: 'moderate-frost',
}

describe('gardenInputSchema', () => {
  it('accepts a known country and zone band', () => {
    expect(gardenInputSchema.safeParse(validGarden).success).toBe(true)
  })

  it('rejects an unknown country or band', () => {
    expect(
      gardenInputSchema.safeParse({ ...validGarden, country: 'US' }).success,
    ).toBe(false)
    expect(
      gardenInputSchema.safeParse({ ...validGarden, zoneBandId: 'tropical' })
        .success,
    ).toBe(false)
  })

  it('rejects an empty garden name', () => {
    expect(
      gardenInputSchema.safeParse({ ...validGarden, name: '   ' }).success,
    ).toBe(false)
  })
})

describe('plantCreateSchema', () => {
  const validPlant = {
    name: 'Patio tomato',
    catalogId: 1,
    plantedAt: '2026-12-09',
    spot: 'Balcony',
    indoor: false,
    isFavourite: true,
    waterEveryDays: 2,
    fertEveryWeeks: 3,
    notes: '',
    details: null,
  }

  it('accepts a complete plant', () => {
    expect(plantCreateSchema.safeParse(validPlant).success).toBe(true)
  })

  it('rejects impossible calendar dates', () => {
    expect(
      plantCreateSchema.safeParse({ ...validPlant, plantedAt: '2026-02-30' })
        .success,
    ).toBe(false)
  })

  it('rejects out-of-range cadences', () => {
    expect(
      plantCreateSchema.safeParse({ ...validPlant, waterEveryDays: 0 }).success,
    ).toBe(false)
    expect(
      plantCreateSchema.safeParse({ ...validPlant, fertEveryWeeks: 200 })
        .success,
    ).toBe(false)
  })

  it('allows unknown indoor state and as-needed cadences', () => {
    expect(
      plantCreateSchema.safeParse({
        ...validPlant,
        indoor: null,
        waterEveryDays: null,
        fertEveryWeeks: null,
      }).success,
    ).toBe(true)
  })
})

describe('photo schemas', () => {
  it('accepts image content types only', () => {
    expect(
      photoCreateSchema.safeParse({
        plantId: 1,
        caption: '',
        contentType: 'image/png',
        dataBase64: 'abc',
      }).success,
    ).toBe(true)
    expect(
      photoCreateSchema.safeParse({
        plantId: 1,
        caption: '',
        contentType: 'text/html',
        dataBase64: 'abc',
      }).success,
    ).toBe(false)
    expect(
      photoCreateSchema.safeParse({
        plantId: 1,
        caption: '',
        contentType: 'image/svg+xml',
        dataBase64: 'abc',
      }).success,
    ).toBe(false)
  })

  it('requires a non-empty packet image', () => {
    expect(
      packetPhotoSchema.safeParse({
        plantId: 1,
        contentType: 'image/jpeg',
        dataBase64: '',
      }).success,
    ).toBe(false)
  })
})

describe('care and enrichment schemas', () => {
  it('accepts the three care kinds', () => {
    for (const kind of ['water', 'fertilise', 'note']) {
      expect(
        careEventSchema.safeParse({ plantId: 1, kind, note: '' }).success,
      ).toBe(true)
    }
    expect(
      careEventSchema.safeParse({ plantId: 1, kind: 'dig', note: '' }).success,
    ).toBe(false)
  })

  it('requires a useful lookup query', () => {
    expect(enrichSchema.safeParse({ query: 'a' }).success).toBe(false)
    expect(enrichSchema.safeParse({ query: 'tomato' }).success).toBe(true)
  })

  it('validates a plant detail payload', () => {
    expect(plantDetailSchema.safeParse(makeDetail()).success).toBe(true)
    expect(
      plantDetailSchema.safeParse(makeDetail({ waterEveryDays: 0 })).success,
    ).toBe(false)
  })
})
