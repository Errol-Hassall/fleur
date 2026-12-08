import { useMemo, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import {
  BookOpen,
  Droplets,
  Search,
  ShieldAlert,
  Sun,
} from 'lucide-react'
import type { CatalogCategory, CatalogPlant } from '#/lib/types'
import { zoneFit } from '#/lib/zones'
import { listCatalogFn } from '#/server/api'
import { Badge, PageHeader, ZoneFitBadge } from '#/components/ui'

export const Route = createFileRoute('/catalog/')({
  component: CatalogPage,
  loader: () => listCatalogFn(),
})

const categories: { value: CatalogCategory | 'all'; label: string }[] = [
  { value: 'all', label: 'Everything' },
  { value: 'veg', label: 'Vegetables' },
  { value: 'herb', label: 'Herbs' },
  { value: 'flower', label: 'Flowers' },
  { value: 'shrub', label: 'Shrubs' },
  { value: 'tree', label: 'Trees' },
  { value: 'succulent', label: 'Succulents' },
]

const categoryLabels: Record<CatalogCategory, string> = {
  veg: 'Vegetable',
  herb: 'Herb',
  flower: 'Flower',
  shrub: 'Shrub',
  tree: 'Tree',
  succulent: 'Succulent',
}

function CatalogCard({
  plant,
  gardenMinTemp,
}: {
  plant: CatalogPlant
  gardenMinTemp: number | null
}) {
  const fit =
    gardenMinTemp === null
      ? null
      : zoneFit(gardenMinTemp, plant.minTempC, plant.maxTempC, plant.indoor)
  const warning =
    plant.poisonousToHumans === true || plant.poisonousToPets === true

  return (
    <Link
      to="/catalog/$slug"
      params={{ slug: plant.slug }}
      className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md"
    >
      {plant.imageUrl ? (
        <img
          src={plant.imageUrl}
          alt=""
          loading="lazy"
          className="h-36 w-full object-cover"
        />
      ) : (
        <div className="flex h-24 items-center justify-center bg-emerald-50 text-emerald-200">
          <BookOpen className="size-8" aria-hidden />
        </div>
      )}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate font-semibold text-stone-900 group-hover:text-emerald-800">
              {plant.commonName}
            </h2>
            <p className="truncate text-xs italic text-stone-500">
              {plant.scientificName}
            </p>
          </div>
          <Badge tone="stone">
            {plant.category ? categoryLabels[plant.category] : 'Plant'}
          </Badge>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {fit ? <ZoneFitBadge fit={fit} /> : null}
          <Badge tone={plant.cycle === 'perennial' ? 'violet' : 'stone'}>
            {plant.cycle}
          </Badge>
          {plant.indoor ? <Badge tone="sky">Indoors</Badge> : null}
          {warning ? (
            <Badge tone="red">
              <ShieldAlert className="size-3" aria-hidden />
              Poisonous
            </Badge>
          ) : null}
        </div>

        <div className="mt-auto flex flex-wrap gap-x-3 gap-y-1 pt-1 text-xs text-stone-600">
          {plant.sunlight ? (
            <span className="inline-flex items-center gap-1">
              <Sun className="size-3 text-amber-600" aria-hidden />
              {plant.sunlight}
            </span>
          ) : null}
          {plant.waterEveryDays ? (
            <span className="inline-flex items-center gap-1">
              <Droplets className="size-3 text-sky-600" aria-hidden />
              every {plant.waterEveryDays}d
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  )
}

function CatalogPage() {
  const { catalog, garden } = Route.useLoaderData()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<CatalogCategory | 'all'>('all')
  const [place, setPlace] = useState<'all' | 'outdoor' | 'indoor'>('all')

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return catalog.filter((plant) => {
      if (category !== 'all' && plant.category !== category) return false
      if (place === 'indoor' && plant.indoor !== true) return false
      if (place === 'outdoor' && plant.indoor === true) return false
      if (!needle) return true
      return `${plant.commonName} ${plant.scientificName ?? ''}`
        .toLowerCase()
        .includes(needle)
    })
  }, [catalog, category, place, query])

  return (
    <div>
      <PageHeader
        title="Plant catalog"
        description={
          <>
            {catalog.length} beginner-friendly plants, curated with care,
            companions and both-hemisphere planting windows. Use zone fit to
            narrow the list before you buy.{' '}
            {garden
              ? `Your garden is rated ${garden.zoneLabel}.`
              : 'Set your garden zone to see fit badges.'}
          </>
        }
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute top-2.5 left-3 size-4 text-stone-400"
            aria-hidden
          />
          <label htmlFor="catalog-search" className="sr-only">
            Search the catalog
          </label>
          <input
            id="catalog-search"
            type="search"
            className="field pl-9"
            placeholder="Search plants…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter by category"
            className="field w-auto"
            value={category}
            onChange={(event) =>
              setCategory(event.target.value as CatalogCategory | 'all')
            }
          >
            {categories.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by where it grows"
            className="field w-auto"
            value={place}
            onChange={(event) =>
              setPlace(event.target.value as 'all' | 'outdoor' | 'indoor')
            }
          >
            <option value="all">Indoor or outdoor</option>
            <option value="outdoor">Outdoor</option>
            <option value="indoor">Indoor suitable</option>
          </select>
        </div>
      </div>

      <p className="mb-3 text-sm text-stone-500" role="status">
        {filtered.length} plant{filtered.length === 1 ? '' : 's'} shown
      </p>

      {filtered.length === 0 ? (
        <div className="card px-6 py-10 text-center text-sm text-stone-600">
          No catalog plants match those filters.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((plant) => (
            <CatalogCard
              key={plant.id}
              plant={plant}
              gardenMinTemp={garden?.minWinterTempC ?? null}
            />
          ))}
        </div>
      )}
    </div>
  )
}
