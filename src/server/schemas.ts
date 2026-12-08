import { z } from 'zod'
import { isIsoDate } from '#/lib/date'
import { COUNTRY_CODES, findZoneBand } from '#/lib/zones'
import type { CountryCode } from '#/lib/types'

const isoDate = z.string().refine(isIsoDate, 'Use a real date (YYYY-MM-DD)')

const plantingWindowSchema = z.object({
  start: z.number().int().min(1).max(12),
  end: z.number().int().min(1).max(12),
})

const commonProblemSchema = z.object({
  name: z.string().trim().min(1).max(120),
  fix: z.string().trim().min(1).max(600),
})

const categorySchema = z.enum([
  'veg',
  'herb',
  'flower',
  'shrub',
  'tree',
  'succulent',
])

const cycleSchema = z.enum(['annual', 'biennial', 'perennial'])

export const plantDetailSchema = z.object({
  commonName: z.string().trim().min(1).max(120),
  scientificName: z.string().trim().max(200).nullable(),
  category: categorySchema.nullable(),
  description: z.string().trim().max(2000).nullable(),
  minTempC: z.number().min(-60).max(40).nullable(),
  maxTempC: z.number().min(-60).max(40).nullable(),
  zoneLabel: z.string().trim().max(60).nullable(),
  indoor: z.boolean().nullable(),
  cycle: cycleSchema.nullable(),
  plantingMonthsNh: z.array(plantingWindowSchema),
  plantingMonthsSh: z.array(plantingWindowSchema),
  floweringSeason: z.string().trim().max(120).nullable(),
  harvestSeason: z.string().trim().max(120).nullable(),
  sunlight: z.string().trim().max(120).nullable(),
  waterEveryDays: z.number().int().min(1).max(365).nullable(),
  wateringBenchmark: z.string().trim().max(60).nullable(),
  fertEveryWeeks: z.number().int().min(1).max(104).nullable(),
  fertNote: z.string().trim().max(400).nullable(),
  pruningMonths: z.array(z.number().int().min(1).max(12)),
  pruningCountNote: z.string().trim().max(400).nullable(),
  maintenance: z.string().trim().max(60).nullable(),
  careLevel: z.string().trim().max(60).nullable(),
  growthRate: z.string().trim().max(60).nullable(),
  droughtTolerant: z.boolean().nullable(),
  saltTolerant: z.boolean().nullable(),
  soil: z.string().trim().max(200).nullable(),
  dimensions: z.string().trim().max(120).nullable(),
  poisonousToHumans: z.boolean().nullable(),
  poisonousToPets: z.boolean().nullable(),
  edibleFruit: z.boolean().nullable(),
  edibleLeaf: z.boolean().nullable(),
  medicinal: z.boolean().nullable(),
  attracts: z.array(z.string().trim().min(1).max(60)),
  propagation: z.array(z.string().trim().min(1).max(60)),
  commonProblems: z.array(commonProblemSchema),
  imageUrl: z.string().trim().max(1000).nullable(),
  imageLicense: z.string().trim().max(200).nullable(),
  imageAttribution: z.string().trim().max(400).nullable(),
})

export const gardenInputSchema = z
  .object({
    country: z.enum(COUNTRY_CODES as [CountryCode, ...CountryCode[]]),
    name: z.string().trim().min(1, 'Give your garden a name').max(80),
    locationLabel: z.string().trim().max(120),
    zoneBandId: z.string().trim().min(1, 'Pick your winter conditions'),
  })
  .superRefine((value, context) => {
    if (!findZoneBand(value.country, value.zoneBandId)) {
      context.addIssue({
        code: 'custom',
        path: ['zoneBandId'],
        message: 'Pick a zone band for the selected country',
      })
    }
  })

export const plantCreateSchema = z.object({
  name: z.string().trim().min(1, 'Give the plant a name').max(120),
  catalogId: z.number().int().positive().nullable(),
  plantedAt: isoDate,
  spot: z.string().trim().max(80),
  indoor: z.boolean().nullable(),
  isFavourite: z.boolean(),
  waterEveryDays: z.number().int().min(1).max(365).nullable(),
  fertEveryWeeks: z.number().int().min(1).max(104).nullable(),
  notes: z.string().trim().max(4000),
  details: plantDetailSchema.nullable(),
})

export const plantUpdateSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().trim().min(1).max(120).optional(),
  status: z.enum(['growing', 'finished', 'dead']).optional(),
  spot: z.string().trim().max(80).optional(),
  indoor: z.boolean().nullable().optional(),
  isFavourite: z.boolean().optional(),
  waterEveryDays: z.number().int().min(1).max(365).nullable().optional(),
  fertEveryWeeks: z.number().int().min(1).max(104).nullable().optional(),
  notes: z.string().trim().max(4000).optional(),
})

export const plantIdSchema = z.object({
  id: z.number().int().positive(),
})

export const plantSlugSchema = z.object({
  slug: z.string().trim().min(1).max(120),
})

export const careEventSchema = z.object({
  plantId: z.number().int().positive(),
  kind: z.enum(['water', 'fertilise', 'note']),
  note: z.string().trim().max(500),
})

const imageContentType = z
  .string()
  .trim()
  .regex(/^image\/[a-z0-9.+-]+$/i, 'Upload an image file')
  // SVG can carry script when opened as a document; photos are raster only.
  .refine((value) => !value.toLowerCase().includes('svg'), 'SVG is not supported')

export const photoCreateSchema = z.object({
  plantId: z.number().int().positive(),
  caption: z.string().trim().max(200),
  contentType: imageContentType,
  dataBase64: z.string().min(1, 'The image is empty'),
})

export const packetPhotoSchema = z.object({
  plantId: z.number().int().positive(),
  contentType: imageContentType,
  dataBase64: z.string().min(1, 'The image is empty'),
})

export const enrichSchema = z.object({
  query: z.string().trim().min(2, 'Type at least two characters').max(120),
})

export type GardenInput = z.infer<typeof gardenInputSchema>
export type PlantCreateInput = z.infer<typeof plantCreateSchema>
export type PlantUpdateInput = z.infer<typeof plantUpdateSchema>
export type CareEventInput = z.infer<typeof careEventSchema>
export type PhotoCreateInput = z.infer<typeof photoCreateSchema>
export type PacketPhotoInput = z.infer<typeof packetPhotoSchema>
export type EnrichInput = z.infer<typeof enrichSchema>
