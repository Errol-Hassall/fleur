import { createServerFn } from '@tanstack/react-start'
import type { PlantDetail } from '#/lib/types'
import type { ZoneFit } from '#/lib/types'
import { buildDueItems, lastCareMap } from '#/lib/care'
import {
  badCompanionWarnings,
  resolveCompanions,
} from '#/lib/companions'
import { mergeDetail } from '#/lib/details'
import {
  plantingStatus,
  replantSuggestions,
  seasonLabel,
  windowsForHemisphere,
} from '#/lib/planting'
import { getCountry, zoneFit, zoneFitCopy } from '#/lib/zones'
import { enrichPlant } from './enrichment'
import {
  addCareEvent,
  addPhoto,
  countCatalog,
  createPlant,
  getCatalogBySlug,
  getCatalogById,
  getGarden,
  getPacketPhoto,
  getPhoto,
  getPlant,
  lastCareEvents,
  listCareEvents,
  listCatalog,
  listPlants,
  listPhotos,
  listRecentCare,
  saveGarden,
  setPacketPhoto,
  updatePlant,
} from './repo'
import {
  careEventSchema,
  enrichSchema,
  gardenInputSchema,
  packetPhotoSchema,
  photoCreateSchema,
  plantCreateSchema,
  plantIdSchema,
  plantSlugSchema,
  plantUpdateSchema,
} from './schemas'
import { serverTodayIso } from './today'

function decodeBase64(dataBase64: string): Uint8Array {
  return new Uint8Array(Buffer.from(dataBase64, 'base64'))
}

export const getGardenFn = createServerFn().handler(async () => getGarden())

export const saveGardenFn = createServerFn({ method: 'POST' })
  .validator(gardenInputSchema)
  .handler(async ({ data }) => {
    const country = getCountry(data.country)
    const band = country.zoneBands.find((item) => item.id === data.zoneBandId)
    if (!band) throw new Error('Unknown zone band')
    return saveGarden({
      country: data.country,
      name: data.name,
      locationLabel: data.locationLabel,
      minWinterTempC: band.tempC,
      zoneLabel: band.label,
    })
  })

export const listCatalogFn = createServerFn().handler(async () => {
  const garden = getGarden()
  return {
    garden,
    catalog: listCatalog(),
    today: serverTodayIso(),
    hemisphere: garden ? getCountry(garden.country).hemisphere : 'S',
  }
})

export const getCatalogPlantFn = createServerFn()
  .validator(plantSlugSchema)
  .handler(async ({ data }) => {
    const plant = getCatalogBySlug(data.slug)
    if (!plant) throw new Error('Plant not found in the catalog')
    const all = listCatalog()
    const bySlug = new Map(all.map((item) => [item.slug, item]))
    const garden = getGarden()
    const hemisphere = garden ? getCountry(garden.country).hemisphere : 'S'
    const today = serverTodayIso()
    return {
      plant,
      garden,
      hemisphere,
      today,
      goodCompanions: resolveCompanions(plant.goodCompanions, bySlug),
      badCompanions: resolveCompanions(plant.badCompanions, bySlug),
      plantingStatus: plantingStatus(
        windowsForHemisphere(plant, hemisphere),
        today,
      ),
      season: seasonLabel(windowsForHemisphere(plant, hemisphere)),
    }
  })

export const listPlantsFn = createServerFn().handler(async () => {
  const plants = listPlants()
  const garden = getGarden()
  const today = serverTodayIso()
  const last = lastCareEvents()
  return {
    garden,
    today,
    plants,
    due: buildDueItems(plants, lastCareMap(last), today),
    warnings: badCompanionWarnings(plants),
  }
})

export const getPlantPageFn = createServerFn()
  .validator(plantIdSchema)
  .handler(async ({ data }) => {
    const plant = getPlant(data.id)
    if (!plant) throw new Error('Plant not found')

    const garden = getGarden()
    const allCatalog = listCatalog()
    const bySlug = new Map(allCatalog.map((item) => [item.slug, item]))
    const detail = mergeDetail(plant.catalog, plant.details)
    const indoor = plant.indoor ?? detail?.indoor ?? null

    let zone: {
      fit: ZoneFit
      label: string
      message: string
    } | null = null
    if (garden) {
      const fit = zoneFit(
        garden.minWinterTempC,
        detail?.minTempC ?? null,
        detail?.maxTempC ?? null,
        indoor,
      )
      const copy = zoneFitCopy(
        fit,
        garden.minWinterTempC,
        detail?.minTempC ?? null,
        detail?.maxTempC ?? null,
      )
      zone = { fit, ...copy }
    }

    const warnings = badCompanionWarnings(listPlants()).filter(
      (warning) => warning.plantId === plant.id,
    )

    return {
      plant,
      detail,
      zone,
      today: serverTodayIso(),
      hemisphere: garden ? getCountry(garden.country).hemisphere : 'S',
      photos: listPhotos(plant.id),
      careEvents: listCareEvents(plant.id),
      goodCompanions: resolveCompanions(
        plant.catalog?.goodCompanions ?? [],
        bySlug,
      ),
      badCompanions: resolveCompanions(
        plant.catalog?.badCompanions ?? [],
        bySlug,
      ),
      warnings,
    }
  })

export const createPlantFn = createServerFn({ method: 'POST' })
  .validator(plantCreateSchema)
  .handler(async ({ data }) => {
    if (data.catalogId !== null && !getCatalogById(data.catalogId)) {
      throw new Error('That catalog plant no longer exists')
    }
    return createPlant({
      name: data.name,
      catalogId: data.catalogId,
      plantedAt: data.plantedAt,
      spot: data.spot,
      indoor: data.indoor,
      isFavourite: data.isFavourite,
      waterEveryDays: data.waterEveryDays,
      fertEveryWeeks: data.fertEveryWeeks,
      notes: data.notes,
      details: data.details,
    })
  })

export const updatePlantFn = createServerFn({ method: 'POST' })
  .validator(plantUpdateSchema)
  .handler(async ({ data }) => {
    if (!getPlant(data.id)) throw new Error('Plant not found')
    return updatePlant(data)
  })

export const addCareEventFn = createServerFn({ method: 'POST' })
  .validator(careEventSchema)
  .handler(async ({ data }) => {
    if (!getPlant(data.plantId)) throw new Error('Plant not found')
    return addCareEvent({
      plantId: data.plantId,
      kind: data.kind,
      at: serverTodayIso(),
      note: data.note,
    })
  })

export const addPhotoFn = createServerFn({ method: 'POST' })
  .validator(photoCreateSchema)
  .handler(async ({ data }) => {
    if (!getPlant(data.plantId)) throw new Error('Plant not found')
    const id = addPhoto({
      plantId: data.plantId,
      takenAt: serverTodayIso(),
      caption: data.caption,
      contentType: data.contentType,
      data: decodeBase64(data.dataBase64),
    })
    return { id }
  })

export const setPacketPhotoFn = createServerFn({ method: 'POST' })
  .validator(packetPhotoSchema)
  .handler(async ({ data }) => {
    if (!getPlant(data.plantId)) throw new Error('Plant not found')
    setPacketPhoto(
      data.plantId,
      data.contentType,
      decodeBase64(data.dataBase64),
    )
    return { ok: true }
  })

export const enrichPlantFn = createServerFn({ method: 'POST' })
  .validator(enrichSchema)
  .handler(async ({ data }) => enrichPlant(data.query))

export const getDashboardFn = createServerFn().handler(async () => {
  const garden = getGarden()
  const plants = listPlants()
  const today = serverTodayIso()
  const last = lastCareEvents()
  const hemisphere = garden ? getCountry(garden.country).hemisphere : 'S'
  const replant = replantSuggestions(plants, hemisphere, today)
  const warnings = badCompanionWarnings(plants)
  return {
    garden,
    due: buildDueItems(plants, lastCareMap(last), today),
    replant,
    companionWarnings: warnings.length,
    plantCount: plants.length,
    catalogCount: countCatalog(),
    recentCare: listRecentCare(6),
    today,
  }
})

// Only used by the raw image server routes, not by React.
export function readPhoto(id: number) {
  return getPhoto(id)
}

export function readPacketPhoto(plantId: number) {
  return getPacketPhoto(plantId)
}

export type PlantPageData = Awaited<ReturnType<typeof getPlantPageFn>>
export type DashboardPayload = Awaited<ReturnType<typeof getDashboardFn>>
export type PlantDraft = PlantDetail
