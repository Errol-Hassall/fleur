import { addDays, parseIsoDate } from './date'
import type { DueItem, MyPlant } from './types'

export type DueState = {
  dueDate: string
  due: boolean
  overdueDays: number
}

export function careDue(
  baseIso: string,
  intervalDays: number,
  todayIso: string,
): DueState {
  const dueDate = addDays(baseIso, intervalDays)
  const overdueDays = Math.max(
    0,
    Math.round(
      (parseIsoDate(todayIso).getTime() - parseIsoDate(dueDate).getTime()) /
        86_400_000,
    ),
  )
  return { dueDate, due: dueDate <= todayIso, overdueDays }
}

export type LastCare = {
  plantId: number
  kind: 'water' | 'fertilise'
  lastAt: string
}

export function lastCareMap(
  events: LastCare[],
): Map<string, string> {
  const map = new Map<string, string>()
  for (const event of events) {
    const key = `${event.plantId}:${event.kind}`
    const existing = map.get(key)
    if (!existing || event.lastAt > existing) map.set(key, event.lastAt)
  }
  return map
}

function dueFor(
  plant: MyPlant,
  kind: 'water' | 'fertilise',
  intervalDays: number | null,
  lastAt: string | undefined,
  todayIso: string,
): DueItem | null {
  if (intervalDays === null) return null
  const base = lastAt ?? plant.plantedAt
  const state = careDue(base, intervalDays, todayIso)
  if (!state.due) return null
  return {
    plantId: plant.id,
    plantName: plant.name,
    kind,
    dueDate: state.dueDate,
    overdueDays: state.overdueDays,
  }
}

export function buildDueItems(
  plants: MyPlant[],
  lastCare: Map<string, string>,
  todayIso: string,
): DueItem[] {
  const items: DueItem[] = []
  for (const plant of plants) {
    if (plant.status !== 'growing') continue
    const water = dueFor(
      plant,
      'water',
      plant.waterEveryDays,
      lastCare.get(`${plant.id}:water`),
      todayIso,
    )
    if (water) items.push(water)
    const fert = dueFor(
      plant,
      'fertilise',
      plant.fertEveryWeeks === null ? null : plant.fertEveryWeeks * 7,
      lastCare.get(`${plant.id}:fertilise`),
      todayIso,
    )
    if (fert) items.push(fert)
  }
  return items.sort(
    (a, b) =>
      b.overdueDays - a.overdueDays ||
      a.plantName.localeCompare(b.plantName) ||
      a.kind.localeCompare(b.kind),
  )
}
