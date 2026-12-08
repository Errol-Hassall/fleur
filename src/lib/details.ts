import type { PlantDetail } from './types'

export const EMPTY_DETAIL: PlantDetail = {
  commonName: '',
  scientificName: null,
  category: null,
  description: null,
  minTempC: null,
  maxTempC: null,
  zoneLabel: null,
  indoor: null,
  cycle: null,
  plantingMonthsNh: [],
  plantingMonthsSh: [],
  floweringSeason: null,
  harvestSeason: null,
  sunlight: null,
  waterEveryDays: null,
  wateringBenchmark: null,
  fertEveryWeeks: null,
  fertNote: null,
  pruningMonths: [],
  pruningCountNote: null,
  maintenance: null,
  careLevel: null,
  growthRate: null,
  droughtTolerant: null,
  saltTolerant: null,
  soil: null,
  dimensions: null,
  poisonousToHumans: null,
  poisonousToPets: null,
  edibleFruit: null,
  edibleLeaf: null,
  medicinal: null,
  attracts: [],
  propagation: [],
  commonProblems: [],
  imageUrl: null,
  imageLicense: null,
  imageAttribution: null,
}

type DetailKey = keyof PlantDetail

/**
 * Combine a curated catalog entry with runtime-fetched detail.
 * Catalog values win; runtime detail only fills gaps. Toxicity is the
 * exception: an explicit "poisonous" from either side always wins, so a
 * source conflict can never quietly downgrade a plant to "safe".
 */
export function mergeDetail(
  catalogDetail: PlantDetail | null,
  runtimeDetail: PlantDetail | null,
): PlantDetail | null {
  if (!catalogDetail && !runtimeDetail) return null
  const base = catalogDetail ?? runtimeDetail
  const fill = catalogDetail ? runtimeDetail : null
  if (!base) return null
  const merged = { ...base } as PlantDetail
  if (!fill) return merged
  for (const key of Object.keys(EMPTY_DETAIL) as DetailKey[]) {
    if (key === 'poisonousToHumans' || key === 'poisonousToPets') {
      const fromCatalog = catalogDetail?.[key] ?? null
      const fromRuntime = runtimeDetail?.[key] ?? null
      merged[key] =
        fromCatalog === true || fromRuntime === true
          ? true
          : fromCatalog === false
            ? false
            : fromRuntime
      continue
    }
    const value = merged[key]
    const fallback = fill[key]
    if (
      value === null ||
      value === '' ||
      (Array.isArray(value) && value.length === 0)
    ) {
      Object.assign(merged, { [key]: fallback })
    }
  }
  return merged
}
