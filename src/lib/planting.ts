import { monthName, parseIsoDate } from './date'
import type {
  Hemisphere,
  MyPlant,
  PlantDetail,
  PlantingWindow,
  ReplantSuggestion,
} from './types'

export function inWindow(month: number, window: PlantingWindow): boolean {
  if (window.start <= window.end) {
    return month >= window.start && month <= window.end
  }
  return month >= window.start || month <= window.end
}

export function windowsForHemisphere(
  detail: Pick<PlantDetail, 'plantingMonthsNh' | 'plantingMonthsSh'>,
  hemisphere: Hemisphere,
): PlantingWindow[] {
  return hemisphere === 'S' ? detail.plantingMonthsSh : detail.plantingMonthsNh
}

export function seasonLabel(windows: PlantingWindow[]): string {
  return windows
    .map((window) => `${monthName(window.start)}–${monthName(window.end)}`)
    .join(', ')
}

function nextStartDate(
  window: PlantingWindow,
  todayIso: string,
): Date | null {
  const today = parseIsoDate(todayIso)
  const year = today.getUTCFullYear()
  const candidates = [year - 1, year, year + 1].map(
    (y) => new Date(Date.UTC(y, window.start - 1, 1)),
  )
  return candidates.find((date) => date >= today) ?? null
}

export type PlantingStatus = 'in-season' | 'approaching' | null

export function plantingStatus(
  windows: PlantingWindow[],
  todayIso: string,
): PlantingStatus {
  const today = parseIsoDate(todayIso)
  const month = today.getUTCMonth() + 1
  if (windows.some((window) => inWindow(month, window))) return 'in-season'

  for (const window of windows) {
    const start = nextStartDate(window, todayIso)
    if (!start) continue
    const days = Math.round(
      (start.getTime() - today.getTime()) / 86_400_000,
    )
    if (days >= 0 && days <= 30) return 'approaching'
  }
  return null
}

export function replantSuggestions(
  plants: MyPlant[],
  hemisphere: Hemisphere,
  todayIso: string,
): ReplantSuggestion[] {
  const suggestions: ReplantSuggestion[] = []
  const seen = new Set<number>()

  for (const plant of plants) {
    if (!plant.catalog || plant.catalog.cycle !== 'annual') continue
    if (seen.has(plant.id)) continue
    const windows = windowsForHemisphere(plant.catalog, hemisphere)
    const status = plantingStatus(windows, todayIso)
    if (!status) continue
    seen.add(plant.id)
    suggestions.push({
      plantId: plant.id,
      plantName: plant.name,
      slug: plant.catalog.slug,
      status,
      season: seasonLabel(windows),
      favourite: plant.isFavourite,
      finished: plant.status === 'finished' || plant.status === 'dead',
    })
  }

  return suggestions.sort((a, b) => {
    if (a.favourite !== b.favourite) return a.favourite ? -1 : 1
    if (a.finished !== b.finished) return a.finished ? -1 : 1
    if (a.status !== b.status) return a.status === 'in-season' ? -1 : 1
    return a.plantName.localeCompare(b.plantName)
  })
}
