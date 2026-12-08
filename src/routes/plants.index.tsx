import { useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import {
  Droplets,
  Heart,
  MapPin,
  Plus,
  Search,
  Sprout,
  TriangleAlert,
} from 'lucide-react'
import type { MyPlant } from '#/lib/types'
import { mergeDetail } from '#/lib/details'
import { listPlantsFn } from '#/server/api'
import {
  Badge,
  EmptyState,
  PageHeader,
  ZoneFitBadge,
} from '#/components/ui'
import { zoneFit } from '#/lib/zones'

export const Route = createFileRoute('/plants/')({
  component: PlantsPage,
  loader: () => listPlantsFn(),
})

function statusLabel(plant: MyPlant): string {
  if (plant.status === 'finished') return 'Finished'
  if (plant.status === 'dead') return 'Dead'
  return 'Growing'
}

function PlantCard({
  plant,
  dueKinds,
  warning,
  gardenMinTemp,
}: {
  plant: MyPlant
  dueKinds: string[]
  warning: boolean
  gardenMinTemp: number | null
}) {
  const detail = mergeDetail(plant.catalog, plant.details)
  const fit =
    gardenMinTemp === null
      ? null
      : zoneFit(
          gardenMinTemp,
          detail?.minTempC ?? null,
          detail?.maxTempC ?? null,
          plant.indoor ?? detail?.indoor ?? null,
        )

  return (
    <Link
      to="/plants/$id"
      params={{ id: String(plant.id) }}
      className="card flex flex-col gap-2 p-4 transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            {plant.isFavourite ? (
              <Heart
                className="size-3.5 shrink-0 fill-rose-500 text-rose-500"
                aria-label="Favourite"
              />
            ) : null}
            <h2 className="truncate font-semibold text-stone-900">
              {plant.name}
            </h2>
          </div>
          {plant.catalog?.scientificName ? (
            <p className="truncate text-xs italic text-stone-500">
              {plant.catalog.scientificName}
            </p>
          ) : null}
        </div>
        <Badge
          tone={
            plant.status === 'growing'
              ? 'green'
              : plant.status === 'finished'
                ? 'stone'
                : 'red'
          }
        >
          {statusLabel(plant)}
        </Badge>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {plant.indoor === true ? (
          <Badge tone="sky">Indoors</Badge>
        ) : plant.indoor === false ? (
          <Badge tone="stone">Outdoors</Badge>
        ) : (
          <Badge tone="stone">Indoor/outdoor unknown</Badge>
        )}
        {fit ? <ZoneFitBadge fit={fit} /> : null}
        {dueKinds.includes('water') ? (
          <Badge tone="sky">
            <Droplets className="size-3" aria-hidden /> Water due
          </Badge>
        ) : null}
        {dueKinds.includes('fertilise') ? (
          <Badge tone="amber">
            <Sprout className="size-3" aria-hidden /> Feed due
          </Badge>
        ) : null}
        {warning ? (
          <Badge tone="amber">
            <TriangleAlert className="size-3" aria-hidden /> Companion note
          </Badge>
        ) : null}
      </div>

      <div className="mt-auto flex flex-wrap gap-x-3 gap-y-1 pt-1 text-xs text-stone-500">
        {plant.spot ? (
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3" aria-hidden />
            {plant.spot}
          </span>
        ) : null}
        <span>Planted {plant.plantedAt}</span>
      </div>
    </Link>
  )
}

function PlantsPage() {
  const { plants, garden, due, warnings } = Route.useLoaderData()
  const [query, setQuery] = useState('')

  const filtered = plants.filter((plant) =>
    `${plant.name} ${plant.catalog?.commonName ?? ''} ${plant.spot}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  )
  const warningIds = new Set(warnings.map((warning) => warning.plantId))
  const dueByPlant = new Map<number, string[]>()
  for (const item of due) {
    const list = dueByPlant.get(item.plantId) ?? []
    list.push(item.kind)
    dueByPlant.set(item.plantId, list)
  }

  const groups = [
    {
      key: 'growing',
      title: 'Growing',
      plants: filtered.filter((plant) => plant.status === 'growing'),
    },
    {
      key: 'finished',
      title: 'Finished',
      plants: filtered.filter((plant) => plant.status === 'finished'),
    },
    {
      key: 'dead',
      title: 'Dead',
      plants: filtered.filter((plant) => plant.status === 'dead'),
    },
  ].filter((group) => group.plants.length > 0)

  return (
    <div>
      <PageHeader
        title="My plants"
        description={
          garden
            ? `${plants.length} logged in ${garden.name}. Grouped by status; spot labels are shown on each card.`
            : 'Log a plant and Fleur will track watering, feeding and photos.'
        }
        actions={
          <Link to="/plants/new" className="btn-primary">
            <Plus className="size-4" aria-hidden />
            Log a plant
          </Link>
        }
      />

      {!garden ? (
        <div className="mb-5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950">
          Set up your garden in{' '}
          <Link to="/settings" className="font-semibold underline">
            settings
          </Link>{' '}
          to see zone checks.
        </div>
      ) : null}

      {plants.length === 0 ? (
        <EmptyState
          title="No plants logged yet"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link to="/plants/new" className="btn-primary">
                Log a plant
              </Link>
              <Link to="/catalog" className="btn-secondary">
                Browse the catalog
              </Link>
            </div>
          }
        >
          Start with something easy — lettuce, mint or a cherry tomato.
        </EmptyState>
      ) : (
        <div className="space-y-6">
          <div className="relative max-w-sm">
            <Search
              className="pointer-events-none absolute top-2.5 left-3 size-4 text-stone-400"
              aria-hidden
            />
            <label htmlFor="plant-search" className="sr-only">
              Search your plants
            </label>
            <input
              id="plant-search"
              type="search"
              className="field pl-9"
              placeholder="Search your plants…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>

          {groups.length === 0 ? (
            <p className="text-sm text-stone-600">
              No plants match “{query}”.
            </p>
          ) : (
            groups.map((group) => (
              <section key={group.key} aria-labelledby={`group-${group.key}`}>
                <h2
                  id={`group-${group.key}`}
                  className="mb-3 text-sm font-semibold tracking-wide text-stone-500 uppercase"
                >
                  {group.title} · {group.plants.length}
                </h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {group.plants.map((plant) => (
                    <PlantCard
                      key={plant.id}
                      plant={plant}
                      dueKinds={dueByPlant.get(plant.id) ?? []}
                      warning={warningIds.has(plant.id)}
                      gardenMinTemp={garden?.minWinterTempC ?? null}
                    />
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      )}
    </div>
  )
}
