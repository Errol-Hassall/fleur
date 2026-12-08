import { z } from 'zod'
import { EMPTY_DETAIL, mergeDetail } from '#/lib/details'
import type { PlantDetail } from '#/lib/types'
import { usdaZoneToTempC } from '#/lib/zones'
import {
  getEnrichment,
  getGarden,
  listCatalog,
  tryConsumeApiUsage,
  upsertEnrichment,
} from './repo'
import { serverTodayIso } from './today'

const FETCH_TIMEOUT_MS = 8_000
const CACHE_FRESH_DAYS = 30
const USER_AGENT = 'Fleur/0.1 (self-hosted garden journal)'

function alaBaseUrl(): string {
  return (process.env.ALA_BASE_URL?.trim() || 'https://biocache-ws.ala.org.au').replace(/\/+$/, '')
}

function gbifBaseUrl(): string {
  return (process.env.GBIF_BASE_URL?.trim() || 'https://api.gbif.org').replace(/\/+$/, '')
}

async function fetchJson<T>(
  url: string,
  schema: z.ZodType<T>,
): Promise<T | null> {
  try {
    const response = await fetch(url, {
      headers: { 'user-agent': USER_AGENT, accept: 'application/json' },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    })
    if (!response.ok) return null
    const json: unknown = await response.json()
    const parsed = schema.safeParse(json)
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

const alaAutocompleteSchema = z.object({
  searchResults: z.object({
    results: z.array(
      z
        .object({
          name: z.string().optional(),
          nameComplete: z.string().optional(),
          rank: z.string().optional(),
          kingdom: z.string().optional(),
          guid: z.string().optional(),
          linkIdentifier: z.string().optional(),
          occCount: z.number().optional(),
          commonName: z.union([z.array(z.string()), z.string()]).optional(),
          commonNameSingle: z.string().optional(),
        })
        .passthrough(),
    ),
  }),
})

type AlaMatch = {
  scientificName: string
  commonName: string | null
  guid: string | null
  occurrences: number | null
}

async function lookupAla(query: string): Promise<AlaMatch | null> {
  const url = `${alaBaseUrl()}/ws/autocomplete/search?q=${encodeURIComponent(query)}&pageSize=10`
  const data = await fetchJson(url, alaAutocompleteSchema)
  if (!data) return null

  const plants = data.searchResults.results
    .filter((result) => result.kingdom === 'Plantae')
    .filter((result) => {
      const rank = (result.rank ?? '').toLowerCase()
      return rank === 'species' || rank === 'genus'
    })
    .sort((a, b) => {
      const species = (b.rank ?? '').toLowerCase() === 'species' ? 1 : 0
      const other = (a.rank ?? '').toLowerCase() === 'species' ? 1 : 0
      if (species !== other) return species - other
      return (b.occCount ?? 0) - (a.occCount ?? 0)
    })

  const match = plants[0]
  if (!match) return null

  const scientificName = match.name ?? match.nameComplete ?? query
  const guid = match.guid ?? match.linkIdentifier ?? null
  const commonNames =
    typeof match.commonName === 'string'
      ? [match.commonName]
      : (match.commonName ?? [])
  const commonName = match.commonNameSingle ?? commonNames[0] ?? null

  let occurrences: number | null = null
  if (guid) {
    const occurrenceData = await fetchJson(
      `${alaBaseUrl()}/ws/occurrences/search?q=lsid:${encodeURIComponent(guid)}&pageSize=1`,
      z.object({ totalRecords: z.number() }).passthrough(),
    )
    occurrences = occurrenceData?.totalRecords ?? null
  }

  return { scientificName, commonName, guid, occurrences }
}

const gbifSearchSchema = z.object({
  results: z.array(
    z
      .object({
        key: z.number(),
        canonicalName: z.string().optional(),
        scientificName: z.string().optional(),
        vernacularName: z.string().optional(),
        rank: z.string().optional(),
        taxonomicStatus: z.string().optional(),
      })
      .passthrough(),
  ),
})

type GbifMatch = {
  scientificName: string
  commonName: string | null
  key: number
}

async function lookupGbif(query: string): Promise<GbifMatch | null> {
  const url = `${gbifBaseUrl()}/v1/species/search?q=${encodeURIComponent(query)}&kingdom=Plantae&rank=SPECIES&limit=5`
  const data = await fetchJson(url, gbifSearchSchema)
  if (!data) return null
  const match =
    data.results.find(
      (result) => (result.taxonomicStatus ?? '').toUpperCase() === 'ACCEPTED',
    ) ?? data.results[0]
  if (!match) return null
  return {
    scientificName: match.canonicalName ?? match.scientificName ?? query,
    commonName: match.vernacularName ?? null,
    key: match.key,
  }
}

const perenualSearchSchema = z.object({
  data: z.array(
    z
      .object({
        id: z.number(),
        common_name: z.string().nullable().optional(),
        scientific_name: z.union([z.string(), z.array(z.string())]).nullable().optional(),
        default_image: z
          .object({
            regular_url: z.string().optional(),
            original_url: z.string().optional(),
            license: z.number().optional(),
            license_name: z.string().optional(),
          })
          .passthrough()
          .nullable()
          .optional(),
      })
      .passthrough(),
  ),
})

const perenualDetailSchema = z
  .object({
    id: z.number(),
    common_name: z
      .union([z.string(), z.array(z.string())])
      .nullable()
      .optional(),
    scientific_name: z
      .union([z.string(), z.array(z.string())])
      .nullable()
      .optional(),
    description: z.string().nullable().optional(),
    cycle: z.string().nullable().optional(),
    watering: z.string().nullable().optional(),
    sunlight: z.array(z.string()).nullable().optional(),
    hardiness: z
      .object({
        min: z.union([z.string(), z.number()]).nullable().optional(),
        max: z.union([z.string(), z.number()]).nullable().optional(),
      })
      .nullable()
      .optional(),
    watering_general_benchmark: z
      .object({
        value: z.string().nullable().optional(),
        unit: z.string().nullable().optional(),
      })
      .nullable()
      .optional(),
    pruning_months: z.array(z.string()).nullable().optional(),
    flowers: z.string().nullable().optional(),
    harvest_season: z.string().nullable().optional(),
    growth_rate: z.string().nullable().optional(),
    maintenance: z.string().nullable().optional(),
    care_level: z.string().nullable().optional(),
    soil: z.array(z.string()).nullable().optional(),
    dimensions: z.union([z.string(), z.record(z.string(), z.unknown())]).nullable().optional(),
    drought_tolerant: z.union([z.boolean(), z.number()]).nullable().optional(),
    salt_tolerant: z.union([z.boolean(), z.number()]).nullable().optional(),
    indoor: z.union([z.boolean(), z.number()]).nullable().optional(),
    poisonous_to_humans: z.union([z.boolean(), z.number()]).nullable().optional(),
    poisonous_to_pets: z.union([z.boolean(), z.number()]).nullable().optional(),
    edible_fruit: z.union([z.boolean(), z.number()]).nullable().optional(),
    edible_leaf: z.union([z.boolean(), z.number()]).nullable().optional(),
    medicinal: z.union([z.boolean(), z.number()]).nullable().optional(),
    attracts: z.array(z.string()).nullable().optional(),
    propagation_methods: z.array(z.string()).nullable().optional(),
    propagation: z.array(z.string()).nullable().optional(),
    default_image: z
      .object({
        regular_url: z.string().optional(),
        original_url: z.string().optional(),
        license: z.number().optional(),
        license_name: z.string().optional(),
      })
      .passthrough()
      .nullable()
      .optional(),
    plant_anatomy: z.array(z.unknown()).nullable().optional(),
  })
  .passthrough()

type PerenualConfig = {
  key: string
  base: string
  limit: number
  freeRange: boolean
}

function perenualConfig(): PerenualConfig | null {
  const key = process.env.PERENUAL_API_KEY?.trim()
  if (!key) return null
  const base = (
    process.env.PERENUAL_BASE_URL?.trim() || 'https://perenual.com/api'
  ).replace(/\/$/, '')
  const configured = Number(process.env.PERENUAL_DAILY_LIMIT ?? 100)
  const limit =
    Number.isFinite(configured) && configured > 0 ? Math.floor(configured) : 100
  return {
    key,
    base,
    limit,
    freeRange: base === 'https://perenual.com/api',
  }
}

function asText(
  value: string | string[] | null | undefined,
): string | null {
  if (value === null || value === undefined) return null
  if (Array.isArray(value)) return value[0] ?? null
  return value
}

const MONTH_NUMBERS: Record<string, number> = {
  january: 1,
  february: 2,
  march: 3,
  april: 4,
  may: 5,
  june: 6,
  july: 7,
  august: 8,
  september: 9,
  october: 10,
  november: 11,
  december: 12,
}

function monthNumbers(names: string[] | null | undefined): number[] {
  if (!names) return []
  return names
    .map((name) => MONTH_NUMBERS[name.trim().toLowerCase()])
    .filter((month): month is number => typeof month === 'number')
}

function bit(value: boolean | number | null | undefined): boolean | null {
  if (value === null || value === undefined) return null
  return value === true || value === 1
}

function parseWaterDays(
  benchmark: { value?: string | null; unit?: string | null } | null | undefined,
  watering: string | null | undefined,
): number | null {
  const value = benchmark?.value?.trim()
  if (value) {
    const numbers = value.match(/\d+(\.\d+)?/g)?.map(Number) ?? []
    const average =
      numbers.length > 0
        ? numbers.reduce((sum, number) => sum + number, 0) / numbers.length
        : 0
    const unit = benchmark?.unit?.toLowerCase() ?? 'days'
    if (average > 0) {
      return Math.max(
        1,
        Math.round(unit.startsWith('week') ? average * 7 : average),
      )
    }
  }
  switch ((watering ?? '').toLowerCase()) {
    case 'frequent':
      return 2
    case 'average':
      return 5
    case 'minimum':
      return 10
    case 'none':
      return 14
    default:
      return null
  }
}

type PerenualDraft = {
  detail: Partial<PlantDetail>
  id: number
}

async function lookupPerenual(
  query: string,
  notices: string[],
): Promise<PerenualDraft | null> {
  const config = perenualConfig()
  if (!config) {
    notices.push(
      'No PERENUAL_API_KEY configured — care detail, toxicity and images were not fetched.',
    )
    return null
  }

  const date = serverTodayIso()
  if (tryConsumeApiUsage('perenual', date, config.limit) === 'exhausted') {
    notices.push(
      `Perenual daily budget reached (${config.limit}/day) — try tomorrow or point PERENUAL_BASE_URL at a paid endpoint.`,
    )
    return null
  }

  const search = await fetchJson(
    `${config.base}/v2/species-list?key=${encodeURIComponent(config.key)}&q=${encodeURIComponent(query)}`,
    perenualSearchSchema,
  )
  const match = search?.data[0]
  if (!match) {
    notices.push('Perenual found no matching species.')
    return null
  }

  if (config.freeRange && (match.id < 1 || match.id > 3000)) {
    notices.push(
      `Perenual id ${match.id} is outside the free 1–3000 range — configure a paid PERENUAL_BASE_URL/key to use it.`,
    )
    return null
  }

  if (tryConsumeApiUsage('perenual', date, config.limit) === 'exhausted') {
    notices.push(
      `Perenual daily budget reached (${config.limit}/day) — try tomorrow or point PERENUAL_BASE_URL at a paid endpoint.`,
    )
    return null
  }

  const detail = await fetchJson(
    `${config.base}/v2/species/details/${match.id}?key=${encodeURIComponent(config.key)}`,
    perenualDetailSchema,
  )
  if (!detail) {
    notices.push('Perenual could not return species detail.')
    return null
  }

  const benchmark = detail.watering_general_benchmark
  const image = detail.default_image
  const commonName =
    asText(detail.common_name) ?? asText(match.common_name) ?? query
  const scientificName =
    asText(detail.scientific_name) ?? asText(match.scientific_name)

  return {
    id: detail.id,
    detail: {
      commonName,
      scientificName,
      description: detail.description ?? null,
      sunlight: detail.sunlight?.join(', ') ?? null,
      waterEveryDays: parseWaterDays(benchmark, detail.watering),
      wateringBenchmark: benchmark?.value
        ? `${benchmark.value} ${benchmark.unit ?? 'days'}`
        : (detail.watering ?? null),
      minTempC: usdaZoneToTempC(detail.hardiness?.min ?? null),
      maxTempC: usdaZoneToTempC(detail.hardiness?.max ?? null),
      pruningMonths: monthNumbers(detail.pruning_months),
      floweringSeason: detail.flowers ?? null,
      harvestSeason: detail.harvest_season ?? null,
      maintenance: detail.maintenance ?? null,
      careLevel: detail.care_level ?? null,
      growthRate: detail.growth_rate ?? null,
      droughtTolerant: bit(detail.drought_tolerant),
      saltTolerant: bit(detail.salt_tolerant),
      indoor: bit(detail.indoor),
      poisonousToHumans: bit(detail.poisonous_to_humans),
      poisonousToPets: bit(detail.poisonous_to_pets),
      edibleFruit: bit(detail.edible_fruit),
      edibleLeaf: bit(detail.edible_leaf),
      medicinal: bit(detail.medicinal),
      attracts: detail.attracts ?? [],
      propagation:
        detail.propagation_methods ?? detail.propagation ?? [],
      soil: detail.soil?.join(', ') ?? null,
      dimensions:
        typeof detail.dimensions === 'string'
          ? detail.dimensions
          : detail.dimensions
            ? Object.values(detail.dimensions).filter(Boolean).join(' × ')
            : null,
      imageUrl: image?.regular_url ?? image?.original_url ?? null,
      imageLicense: image?.license_name ?? null,
      imageAttribution: image?.license_name
        ? `Perenual / ${image.license_name}`
        : null,
    },
  }
}

function normalizeKey(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, ' ')
}

function daysSince(iso: string): number {
  const then = Date.parse(iso)
  if (Number.isNaN(then)) return Number.POSITIVE_INFINITY
  return (Date.now() - then) / 86_400_000
}

function logSource(
  sourceMeta: Record<string, string>,
  field: string,
  source: string,
): void {
  sourceMeta[field] = source
}

export async function enrichPlant(query: string): Promise<{
  cached: boolean
  draft: PlantDetail
  sources: string[]
  notices: string[]
}> {
  const queryKey = normalizeKey(query)
  const cached = getEnrichment(queryKey)
  if (cached && daysSince(cached.fetchedAt) < CACHE_FRESH_DAYS) {
    return {
      cached: true,
      draft: cached.draft,
      sources: Object.values(cached.sourceMeta),
      notices: [`Used cached detail from ${cached.fetchedAt.slice(0, 10)}.`],
    }
  }

  const notices: string[] = []
  const sourceMeta: Record<string, string> = {}
  const sources: string[] = []
  const draft: PlantDetail = { ...EMPTY_DETAIL, commonName: query.trim() }
  let gbifKey: number | null = null
  let alaGuid: string | null = null
  let perenualId: number | null = null

  const garden = getGarden()
  const country = garden?.country ?? 'AU'

  // Identity: ALA for Australia, GBIF otherwise; each falls back to the other.
  let identity: { scientificName: string; commonName: string | null } | null =
    null
  if (country === 'AU' || !garden) {
    const ala = await lookupAla(query)
    if (ala) {
      identity = ala
      alaGuid = ala.guid
      sources.push('ALA')
      logSource(sourceMeta, 'identity', 'ALA')
      if (ala.occurrences !== null) {
        notices.push(
          `ALA: ${ala.occurrences.toLocaleString('en-GB')} records in Australia.`,
        )
        logSource(sourceMeta, 'occurrence', 'ALA')
      }
    }
  }
  if (!identity) {
    const gbif = await lookupGbif(query)
    if (gbif) {
      identity = gbif
      gbifKey = gbif.key
      sources.push('GBIF')
      logSource(sourceMeta, 'identity', 'GBIF')
    }
  }
  if (identity) {
    draft.scientificName = identity.scientificName
    draft.commonName = identity.commonName ?? draft.commonName
  } else {
    notices.push('No taxonomy match found — you can still enter the plant manually.')
  }

  const perenual = await lookupPerenual(query, notices)
  if (perenual) {
    perenualId = perenual.id
    sources.push('Perenual')
    for (const [key, value] of Object.entries(perenual.detail)) {
      if (value !== null && value !== undefined && value !== '') {
        Object.assign(draft, { [key]: value })
      }
    }
    logSource(sourceMeta, 'care', 'Perenual')
    if (perenual.detail.poisonousToHumans !== null) {
      logSource(sourceMeta, 'poisonousToHumans', 'Perenual')
    }
    if (perenual.detail.poisonousToPets !== null) {
      logSource(sourceMeta, 'poisonousToPets', 'Perenual')
    }
    if (perenual.detail.imageUrl) logSource(sourceMeta, 'image', 'Perenual')
  }

  // Catalog wins ties and supplies the fields no API has (companions, windows).
  const scientificName = draft.scientificName?.toLowerCase() ?? null
  const catalogMatch = listCatalog().find(
    (plant) =>
      scientificName !== null &&
      plant.scientificName?.toLowerCase() === scientificName,
  )
  const merged = mergeDetail(catalogMatch ?? null, draft) as PlantDetail
  merged.commonName = catalogMatch?.commonName ?? draft.commonName
  if (catalogMatch) {
    sources.push('Catalog')
    logSource(sourceMeta, 'catalog', 'Catalog')
    const toxicityConflict = (
      ['poisonousToHumans', 'poisonousToPets'] as const
    ).some(
      (field) =>
        catalogMatch[field] !== null &&
        draft[field] !== null &&
        catalogMatch[field] !== draft[field],
    )
    if (toxicityConflict) {
      notices.push(
        'Sources disagree on toxicity — Fleur keeps the “poisonous” value rather than guessing safe.',
      )
    }
  }

  if (Object.keys(sourceMeta).length > 0) {
    upsertEnrichment({
      queryKey,
      commonName: merged.commonName,
      scientificName: merged.scientificName,
      gbifKey,
      alaGuid,
      perenualId,
      draft: merged,
      sourceMeta,
      fetchedAt: new Date().toISOString(),
    })
  } else {
    notices.push('Nothing was found online. Fill in the form and save manually.')
  }

  return {
    cached: false,
    draft: merged,
    sources: [...new Set(sources)],
    notices,
  }
}
