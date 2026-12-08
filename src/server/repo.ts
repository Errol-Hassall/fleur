import { EMPTY_DETAIL } from '#/lib/details'
import type { LastCare } from '#/lib/care'
import type {
  CareEvent,
  CareEventWithPlant,
  CatalogCategory,
  CatalogPlant,
  CareKind,
  CommonProblem,
  Garden,
  MyPlant,
  PhotoMeta,
  PlantCycle,
  PlantDetail,
  PlantStatus,
  PlantingWindow,
} from '#/lib/types'
import { getDb } from './db'

type Row = Record<string, unknown>

function num(value: unknown): number | null {
  return value === null || value === undefined ? null : Number(value)
}

function str(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value)
}

function requiredStr(value: unknown): string {
  return value === null || value === undefined ? '' : String(value)
}

function bool(value: unknown): boolean | null {
  if (value === null || value === undefined) return null
  return value === 1 || value === true
}

function boolBit(value: boolean | null | undefined): number | null {
  if (value === null || value === undefined) return null
  return value ? 1 : 0
}

function jsonArray<T>(value: unknown): T[] {
  if (typeof value !== 'string') return []
  try {
    const parsed: unknown = JSON.parse(value)
    return Array.isArray(parsed) ? (parsed as T[]) : []
  } catch {
    return []
  }
}

function parseDetail(value: unknown): PlantDetail | null {
  const raw = str(value)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<PlantDetail>
    return { ...EMPTY_DETAIL, ...parsed }
  } catch {
    return null
  }
}

function mapCatalogRow(row: Row): CatalogPlant {
  return {
    id: Number(row.id),
    slug: requiredStr(row.slug),
    commonName: requiredStr(row.common_name),
    scientificName: requiredStr(row.scientific_name),
    category: requiredStr(row.category) as CatalogCategory,
    description: requiredStr(row.description),
    minTempC: num(row.min_temp_c),
    maxTempC: num(row.max_temp_c),
    zoneLabel: str(row.zone_label),
    indoor: bool(row.indoor),
    cycle: requiredStr(row.cycle) as PlantCycle,
    plantingMonthsNh: jsonArray<PlantingWindow>(row.planting_months_nh),
    plantingMonthsSh: jsonArray<PlantingWindow>(row.planting_months_sh),
    floweringSeason: str(row.flowering_season),
    harvestSeason: str(row.harvest_season),
    sunlight: requiredStr(row.sunlight),
    waterEveryDays: num(row.water_every_days),
    wateringBenchmark: str(row.watering_benchmark),
    fertEveryWeeks: num(row.fert_every_weeks),
    fertNote: str(row.fert_note),
    pruningMonths: jsonArray<number>(row.pruning_months),
    pruningCountNote: str(row.pruning_count_note),
    maintenance: str(row.maintenance),
    careLevel: str(row.care_level),
    growthRate: str(row.growth_rate),
    droughtTolerant: bool(row.drought_tolerant),
    saltTolerant: bool(row.salt_tolerant),
    soil: str(row.soil),
    dimensions: str(row.dimensions),
    poisonousToHumans: bool(row.poisonous_to_humans),
    poisonousToPets: bool(row.poisonous_to_pets),
    edibleFruit: bool(row.edible_fruit),
    edibleLeaf: bool(row.edible_leaf),
    medicinal: bool(row.medicinal),
    attracts: jsonArray<string>(row.attracts),
    propagation: jsonArray<string>(row.propagation),
    commonProblems: jsonArray<CommonProblem>(row.common_problems),
    imageUrl: str(row.image_url),
    imageLicense: str(row.image_license),
    imageAttribution: str(row.image_attribution),
    goodCompanions: jsonArray<string>(row.good_companions),
    badCompanions: jsonArray<string>(row.bad_companions),
  }
}

function mapCareEvent(row: Row): CareEvent {
  return {
    id: Number(row.id),
    plantId: Number(row.plant_id),
    kind: requiredStr(row.kind) as CareKind,
    at: requiredStr(row.at),
    note: requiredStr(row.note),
  }
}

export function getGarden(): Garden | null {
  const row = getDb().prepare('SELECT * FROM garden WHERE id = 1').get() as
    | Row
    | undefined
  if (!row) return null
  return {
    country: requiredStr(row.country) as Garden['country'],
    name: requiredStr(row.name),
    locationLabel: requiredStr(row.location_label),
    minWinterTempC: Number(row.min_winter_temp_c),
    zoneLabel: requiredStr(row.zone_label),
  }
}

export function saveGarden(garden: Garden): Garden {
  getDb()
    .prepare(
      `INSERT INTO garden (id, country, name, location_label, min_winter_temp_c, zone_label)
       VALUES (1, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         country = excluded.country,
         name = excluded.name,
         location_label = excluded.location_label,
         min_winter_temp_c = excluded.min_winter_temp_c,
         zone_label = excluded.zone_label`,
    )
    .run(
      garden.country,
      garden.name,
      garden.locationLabel,
      garden.minWinterTempC,
      garden.zoneLabel,
    )
  return garden
}

export function listCatalog(): CatalogPlant[] {
  const rows = getDb()
    .prepare('SELECT * FROM catalog_plants ORDER BY common_name')
    .all() as Row[]
  return rows.map(mapCatalogRow)
}

export function getCatalogBySlug(slug: string): CatalogPlant | null {
  const row = getDb()
    .prepare('SELECT * FROM catalog_plants WHERE slug = ?')
    .get(slug) as Row | undefined
  return row ? mapCatalogRow(row) : null
}

export function getCatalogById(id: number): CatalogPlant | null {
  const row = getDb()
    .prepare('SELECT * FROM catalog_plants WHERE id = ?')
    .get(id) as Row | undefined
  return row ? mapCatalogRow(row) : null
}

export function countCatalog(): number {
  const row = getDb()
    .prepare('SELECT COUNT(*) AS count FROM catalog_plants')
    .get() as Row
  return Number(row.count)
}

function buildPlant(row: Row, catalog: CatalogPlant | null): MyPlant {
  return {
    id: Number(row.id),
    name: requiredStr(row.name),
    catalogId: num(row.catalog_id),
    plantedAt: requiredStr(row.planted_at),
    spot: requiredStr(row.spot),
    indoor: bool(row.indoor),
    isFavourite: bool(row.is_favourite) === true,
    status: requiredStr(row.status) as PlantStatus,
    waterEveryDays: num(row.water_every_days),
    fertEveryWeeks: num(row.fert_every_weeks),
    notes: requiredStr(row.notes),
    hasPacketImage: row.packet_image !== null && row.packet_image !== undefined,
    details: parseDetail(row.details),
    createdAt: requiredStr(row.created_at),
    catalog,
  }
}

export function listPlants(): MyPlant[] {
  const db = getDb()
  const rows = db
    .prepare(
      `SELECT p.*, c.id AS c_id, c.slug, c.common_name, c.scientific_name, c.category,
              c.description, c.min_temp_c, c.max_temp_c, c.zone_label, c.indoor AS c_indoor,
              c.cycle, c.planting_months_nh, c.planting_months_sh,
              c.flowering_season, c.harvest_season, c.sunlight,
              c.water_every_days AS c_water_every_days,
              c.watering_benchmark, c.fert_every_weeks AS c_fert_every_weeks, c.fert_note,
              c.pruning_months, c.pruning_count_note, c.maintenance, c.care_level,
              c.growth_rate, c.drought_tolerant, c.salt_tolerant, c.soil, c.dimensions,
              c.poisonous_to_humans, c.poisonous_to_pets, c.edible_fruit, c.edible_leaf,
              c.medicinal, c.attracts, c.propagation, c.good_companions,
              c.bad_companions, c.common_problems, c.image_url, c.image_license,
              c.image_attribution
       FROM my_plants p
       LEFT JOIN catalog_plants c ON c.id = p.catalog_id
       ORDER BY p.created_at DESC, p.id DESC`,
    )
    .all() as Row[]

  return rows.map((row) => {
    const catalog =
      row.c_id === null || row.c_id === undefined
        ? null
        : mapCatalogRow({
            id: row.c_id,
            slug: row.slug,
            common_name: row.common_name,
            scientific_name: row.scientific_name,
            category: row.category,
            description: row.description,
            min_temp_c: row.min_temp_c,
            max_temp_c: row.max_temp_c,
            zone_label: row.zone_label,
            indoor: row.c_indoor,
            cycle: row.cycle,
            planting_months_nh: row.planting_months_nh,
            planting_months_sh: row.planting_months_sh,
            flowering_season: row.flowering_season,
            harvest_season: row.harvest_season,
            sunlight: row.sunlight,
            water_every_days: row.c_water_every_days,
            watering_benchmark: row.watering_benchmark,
            fert_every_weeks: row.c_fert_every_weeks,
            fert_note: row.fert_note,
            pruning_months: row.pruning_months,
            pruning_count_note: row.pruning_count_note,
            maintenance: row.maintenance,
            care_level: row.care_level,
            growth_rate: row.growth_rate,
            drought_tolerant: row.drought_tolerant,
            salt_tolerant: row.salt_tolerant,
            soil: row.soil,
            dimensions: row.dimensions,
            poisonous_to_humans: row.poisonous_to_humans,
            poisonous_to_pets: row.poisonous_to_pets,
            edible_fruit: row.edible_fruit,
            edible_leaf: row.edible_leaf,
            medicinal: row.medicinal,
            attracts: row.attracts,
            propagation: row.propagation,
            common_problems: row.common_problems,
            image_url: row.image_url,
            image_license: row.image_license,
            image_attribution: row.image_attribution,
            good_companions: row.good_companions,
            bad_companions: row.bad_companions,
          })
    return buildPlant(row, catalog)
  })
}

export function getPlant(id: number): MyPlant | null {
  const row = getDb()
    .prepare('SELECT * FROM my_plants WHERE id = ?')
    .get(id) as Row | undefined
  if (!row) return null
  const catalogId = num(row.catalog_id)
  return buildPlant(row, catalogId === null ? null : getCatalogById(catalogId))
}

export type CreatePlantInput = {
  name: string
  catalogId: number | null
  plantedAt: string
  spot: string
  indoor: boolean | null
  isFavourite: boolean
  waterEveryDays: number | null
  fertEveryWeeks: number | null
  notes: string
  details: PlantDetail | null
}

export function createPlant(input: CreatePlantInput): MyPlant {
  const result = getDb()
    .prepare(
      `INSERT INTO my_plants (
        name, catalog_id, planted_at, spot, indoor, is_favourite, status,
        water_every_days, fert_every_weeks, notes, details, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'growing', ?, ?, ?, ?, ?)`,
    )
    .run(
      input.name,
      input.catalogId,
      input.plantedAt,
      input.spot,
      boolBit(input.indoor),
      input.isFavourite ? 1 : 0,
      input.waterEveryDays,
      input.fertEveryWeeks,
      input.notes,
      input.details ? JSON.stringify(input.details) : null,
      new Date().toISOString(),
    )
  const plant = getPlant(Number(result.lastInsertRowid))
  if (!plant) throw new Error('Plant could not be created')
  return plant
}

export type UpdatePlantInput = {
  id: number
  name?: string
  status?: PlantStatus
  spot?: string
  indoor?: boolean | null
  isFavourite?: boolean
  waterEveryDays?: number | null
  fertEveryWeeks?: number | null
  notes?: string
}

export function updatePlant(input: UpdatePlantInput): MyPlant {
  const fields: string[] = []
  const values: (string | number | null)[] = []

  if (input.name !== undefined) {
    fields.push('name = ?')
    values.push(input.name)
  }
  if (input.status !== undefined) {
    fields.push('status = ?')
    values.push(input.status)
  }
  if (input.spot !== undefined) {
    fields.push('spot = ?')
    values.push(input.spot)
  }
  if (input.indoor !== undefined) {
    fields.push('indoor = ?')
    values.push(boolBit(input.indoor))
  }
  if (input.isFavourite !== undefined) {
    fields.push('is_favourite = ?')
    values.push(input.isFavourite ? 1 : 0)
  }
  if (input.waterEveryDays !== undefined) {
    fields.push('water_every_days = ?')
    values.push(input.waterEveryDays)
  }
  if (input.fertEveryWeeks !== undefined) {
    fields.push('fert_every_weeks = ?')
    values.push(input.fertEveryWeeks)
  }
  if (input.notes !== undefined) {
    fields.push('notes = ?')
    values.push(input.notes)
  }

  if (fields.length > 0) {
    getDb()
      .prepare(`UPDATE my_plants SET ${fields.join(', ')} WHERE id = ?`)
      .run(...values, input.id)
  }
  const plant = getPlant(input.id)
  if (!plant) throw new Error('Plant not found')
  return plant
}

export function setPacketPhoto(
  plantId: number,
  contentType: string,
  data: Uint8Array,
): void {
  getDb()
    .prepare(
      'UPDATE my_plants SET packet_image = ?, packet_image_content_type = ? WHERE id = ?',
    )
    .run(data, contentType, plantId)
}

export function getPacketPhoto(
  plantId: number,
): { contentType: string; data: Uint8Array } | null {
  const row = getDb()
    .prepare(
      'SELECT packet_image, packet_image_content_type FROM my_plants WHERE id = ?',
    )
    .get(plantId) as Row | undefined
  if (!row || row.packet_image === null || row.packet_image === undefined) {
    return null
  }
  return {
    contentType: requiredStr(row.packet_image_content_type) || 'application/octet-stream',
    data: row.packet_image as Uint8Array,
  }
}

export function addCareEvent(input: {
  plantId: number
  kind: CareKind
  at: string
  note: string
}): CareEvent {
  const result = getDb()
    .prepare('INSERT INTO care_events (plant_id, kind, at, note) VALUES (?, ?, ?, ?)')
    .run(input.plantId, input.kind, input.at, input.note)
  return {
    id: Number(result.lastInsertRowid),
    plantId: input.plantId,
    kind: input.kind,
    at: input.at,
    note: input.note,
  }
}

export function listCareEvents(plantId: number): CareEvent[] {
  const rows = getDb()
    .prepare('SELECT * FROM care_events WHERE plant_id = ? ORDER BY at DESC, id DESC')
    .all(plantId) as Row[]
  return rows.map(mapCareEvent)
}

export function listRecentCare(limit: number): CareEventWithPlant[] {
  const rows = getDb()
    .prepare(
      `SELECT e.*, p.name AS plant_name
       FROM care_events e
       JOIN my_plants p ON p.id = e.plant_id
       ORDER BY e.at DESC, e.id DESC
       LIMIT ?`,
    )
    .all(limit) as Row[]
  return rows.map((row) => ({
    ...mapCareEvent(row),
    plantName: requiredStr(row.plant_name),
  }))
}

export function lastCareEvents(): LastCare[] {
  const rows = getDb()
    .prepare(
      `SELECT plant_id, kind, MAX(at) AS last_at
       FROM care_events
       WHERE kind IN ('water', 'fertilise')
       GROUP BY plant_id, kind`,
    )
    .all() as Row[]
  return rows.map((row) => ({
    plantId: Number(row.plant_id),
    kind: requiredStr(row.kind) as 'water' | 'fertilise',
    lastAt: requiredStr(row.last_at),
  }))
}

export function addPhoto(input: {
  plantId: number
  takenAt: string
  caption: string
  contentType: string
  data: Uint8Array
}): number {
  const result = getDb()
    .prepare(
      'INSERT INTO photos (plant_id, taken_at, caption, content_type, data) VALUES (?, ?, ?, ?, ?)',
    )
    .run(input.plantId, input.takenAt, input.caption, input.contentType, input.data)
  return Number(result.lastInsertRowid)
}

export function listPhotos(plantId: number): PhotoMeta[] {
  const rows = getDb()
    .prepare(
      'SELECT id, plant_id, taken_at, caption, content_type FROM photos WHERE plant_id = ? ORDER BY taken_at DESC, id DESC',
    )
    .all(plantId) as Row[]
  return rows.map((row) => ({
    id: Number(row.id),
    plantId: Number(row.plant_id),
    takenAt: requiredStr(row.taken_at),
    caption: requiredStr(row.caption),
    contentType: requiredStr(row.content_type),
  }))
}

export function getPhoto(
  id: number,
): { contentType: string; data: Uint8Array } | null {
  const row = getDb()
    .prepare('SELECT content_type, data FROM photos WHERE id = ?')
    .get(id) as Row | undefined
  if (!row) return null
  return {
    contentType: requiredStr(row.content_type),
    data: row.data as Uint8Array,
  }
}

export type CachedEnrichment = {
  queryKey: string
  commonName: string
  scientificName: string | null
  gbifKey: number | null
  alaGuid: string | null
  perenualId: number | null
  draft: PlantDetail
  sourceMeta: Record<string, string>
  fetchedAt: string
}

export function getEnrichment(queryKey: string): CachedEnrichment | null {
  const row = getDb()
    .prepare('SELECT * FROM plant_enrichment_cache WHERE query_key = ?')
    .get(queryKey) as Row | undefined
  if (!row) return null
  const draft = parseDetail(row.data)
  if (!draft) return null
  let sourceMeta: Record<string, string> = {}
  try {
    const parsed = JSON.parse(requiredStr(row.source_meta)) as Record<
      string,
      string
    >
    if (parsed && typeof parsed === 'object') sourceMeta = parsed
  } catch {
    sourceMeta = {}
  }
  return {
    queryKey: requiredStr(row.query_key),
    commonName: requiredStr(row.common_name),
    scientificName: str(row.scientific_name),
    gbifKey: num(row.gbif_key),
    alaGuid: str(row.ala_guid),
    perenualId: num(row.perenual_id),
    draft,
    sourceMeta,
    fetchedAt: requiredStr(row.fetched_at),
  }
}

export function upsertEnrichment(input: CachedEnrichment): void {
  getDb()
    .prepare(
      `INSERT INTO plant_enrichment_cache (
        query_key, common_name, scientific_name, gbif_key, ala_guid, perenual_id,
        data, source_meta, fetched_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(query_key) DO UPDATE SET
        common_name = excluded.common_name,
        scientific_name = excluded.scientific_name,
        gbif_key = excluded.gbif_key,
        ala_guid = excluded.ala_guid,
        perenual_id = excluded.perenual_id,
        data = excluded.data,
        source_meta = excluded.source_meta,
        fetched_at = excluded.fetched_at`,
    )
    .run(
      input.queryKey,
      input.commonName,
      input.scientificName,
      input.gbifKey,
      input.alaGuid,
      input.perenualId,
      JSON.stringify(input.draft),
      JSON.stringify(input.sourceMeta),
      input.fetchedAt,
    )
}

export type ApiUsageResult = 'ok' | 'exhausted'

export function tryConsumeApiUsage(
  source: string,
  date: string,
  limit: number,
): ApiUsageResult {
  const db = getDb()
  const row = db
    .prepare('SELECT count FROM api_usage WHERE source = ? AND date = ?')
    .get(source, date) as Row | undefined
  if (Number(row?.count ?? 0) >= limit) return 'exhausted'
  db.prepare(
    `INSERT INTO api_usage (source, date, count) VALUES (?, ?, 1)
     ON CONFLICT(source, date) DO UPDATE SET count = count + 1`,
  ).run(source, date)
  return 'ok'
}

export function getApiUsage(source: string, date: string): number {
  const row = getDb()
    .prepare('SELECT count FROM api_usage WHERE source = ? AND date = ?')
    .get(source, date) as Row | undefined
  return Number(row?.count ?? 0)
}
