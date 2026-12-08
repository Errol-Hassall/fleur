import type { MyPlant } from './types'

export type BadCompanionWarning = {
  plantId: number
  plantName: string
  companions: string[]
  message: string
}

function conflict(a: MyPlant, b: MyPlant): boolean {
  if (!a.catalog || !b.catalog) return false
  return (
    a.catalog.badCompanions.includes(b.catalog.slug) ||
    b.catalog.badCompanions.includes(a.catalog.slug)
  )
}

export function badCompanionWarnings(plants: MyPlant[]): BadCompanionWarning[] {
  const warnings: BadCompanionWarning[] = []
  for (const plant of plants) {
    if (!plant.catalog) continue
    const companions = plants
      .filter((other) => other.id !== plant.id && conflict(plant, other))
      .map((other) => other.name)
    if (companions.length === 0) continue
    warnings.push({
      plantId: plant.id,
      plantName: plant.name,
      companions,
      message: `Keep an eye on ${plant.name} near ${companions.join(', ')} — they don't grow well together.`,
    })
  }
  return warnings
}

export type CompanionRef = { slug: string; name: string }

export function resolveCompanions(
  slugs: string[],
  catalogBySlug: Map<string, { commonName: string }>,
): CompanionRef[] {
  return slugs.map((slug) => ({
    slug,
    name:
      catalogBySlug.get(slug)?.commonName ??
      slug.replace(/-/g, ' ').replace(/^./, (char) => char.toUpperCase()),
  }))
}
