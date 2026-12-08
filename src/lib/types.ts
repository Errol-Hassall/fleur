export type CountryCode = 'AU'
export type Hemisphere = 'N' | 'S'
export type CatalogCategory =
  | 'veg'
  | 'herb'
  | 'flower'
  | 'shrub'
  | 'tree'
  | 'succulent'
export type PlantCycle = 'annual' | 'biennial' | 'perennial'
export type PlantStatus = 'growing' | 'finished' | 'dead'
export type CareKind = 'water' | 'fertilise' | 'note'
export type ZoneFit = 'good' | 'tough' | 'unknown' | 'indoor'

export type PlantingWindow = { start: number; end: number }
export type CommonProblem = { name: string; fix: string }

export type ZoneBand = {
  id: string
  label: string
  tempC: number
}

export type CountryConfig = {
  code: CountryCode
  name: string
  hemisphere: Hemisphere
  zoneBands: ZoneBand[]
}

export type Garden = {
  country: CountryCode
  name: string
  locationLabel: string
  minWinterTempC: number
  zoneLabel: string
}

export type PlantDetail = {
  commonName: string
  scientificName: string | null
  category: CatalogCategory | null
  description: string | null
  minTempC: number | null
  maxTempC: number | null
  zoneLabel: string | null
  indoor: boolean | null
  cycle: PlantCycle | null
  plantingMonthsNh: PlantingWindow[]
  plantingMonthsSh: PlantingWindow[]
  floweringSeason: string | null
  harvestSeason: string | null
  sunlight: string | null
  waterEveryDays: number | null
  wateringBenchmark: string | null
  fertEveryWeeks: number | null
  fertNote: string | null
  pruningMonths: number[]
  pruningCountNote: string | null
  maintenance: string | null
  careLevel: string | null
  growthRate: string | null
  droughtTolerant: boolean | null
  saltTolerant: boolean | null
  soil: string | null
  dimensions: string | null
  poisonousToHumans: boolean | null
  poisonousToPets: boolean | null
  edibleFruit: boolean | null
  edibleLeaf: boolean | null
  medicinal: boolean | null
  attracts: string[]
  propagation: string[]
  commonProblems: CommonProblem[]
  imageUrl: string | null
  imageLicense: string | null
  imageAttribution: string | null
}

export type CatalogPlant = PlantDetail & {
  id: number
  slug: string
  goodCompanions: string[]
  badCompanions: string[]
}

export type MyPlant = {
  id: number
  name: string
  catalogId: number | null
  plantedAt: string
  spot: string
  indoor: boolean | null
  isFavourite: boolean
  status: PlantStatus
  waterEveryDays: number | null
  fertEveryWeeks: number | null
  notes: string
  hasPacketImage: boolean
  details: PlantDetail | null
  createdAt: string
  catalog: CatalogPlant | null
}

export type CareEvent = {
  id: number
  plantId: number
  kind: CareKind
  at: string
  note: string
}

export type CareEventWithPlant = CareEvent & { plantName: string }

export type PhotoMeta = {
  id: number
  plantId: number
  takenAt: string
  caption: string
  contentType: string
}

export type DueItem = {
  plantId: number
  plantName: string
  kind: 'water' | 'fertilise'
  dueDate: string
  overdueDays: number
}

export type ReplantSuggestion = {
  plantId: number
  plantName: string
  slug: string
  status: 'in-season' | 'approaching'
  season: string
  favourite: boolean
  finished: boolean
}

export type DashboardData = {
  garden: Garden | null
  due: DueItem[]
  replant: ReplantSuggestion[]
  companionWarnings: number
  plantCount: number
  recentCare: CareEventWithPlant[]
}

export type EnrichmentResult = {
  cached: boolean
  draft: PlantDetail
  sources: string[]
  notices: string[]
}
