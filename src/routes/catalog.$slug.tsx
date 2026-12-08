import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import {
  ArrowLeft,
  CalendarDays,
  Check,
  Plus,
  ShieldAlert,
  TriangleAlert,
} from 'lucide-react'
import { formatTempC, zoneFit, zoneFitCopy } from '#/lib/zones'
import { getCatalogPlantFn } from '#/server/api'
import { Badge, PageHeader, ZoneFitBadge } from '#/components/ui'
import { PlantProfile } from '#/components/plant-profile'

export const Route = createFileRoute('/catalog/$slug')({
  component: CatalogPlantPage,
  loader: async ({ params }) => {
    try {
      return await getCatalogPlantFn({ data: { slug: params.slug } })
    } catch (error) {
      if (error instanceof Error && error.message.includes('not found')) {
        throw notFound()
      }
      throw error
    }
  },
})

const fitTone = {
  good: 'border-emerald-200 bg-emerald-50 text-emerald-950',
  tough: 'border-amber-300 bg-amber-50 text-amber-950',
  unknown: 'border-stone-200 bg-stone-50 text-stone-800',
  indoor: 'border-sky-200 bg-sky-50 text-sky-950',
} as const

function CatalogPlantPage() {
  const data = Route.useLoaderData()
  const plant = data.plant
  const garden = data.garden
  const fit = garden
    ? zoneFit(
        garden.minWinterTempC,
        plant.minTempC,
        plant.maxTempC,
        plant.indoor,
      )
    : null
  const fitCopy =
    fit && garden
      ? zoneFitCopy(
          fit,
          garden.minWinterTempC,
          plant.minTempC,
          plant.maxTempC,
        )
      : null
  const poisonous =
    plant.poisonousToHumans === true || plant.poisonousToPets === true

  return (
    <div>
      <Link
        to="/catalog"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-emerald-800"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to catalog
      </Link>

      <div className="card overflow-hidden">
        <div className="grid md:grid-cols-[1.4fr_1fr]">
          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="stone">{plant.category}</Badge>
              <Badge tone={plant.cycle === 'perennial' ? 'violet' : 'stone'}>
                {plant.cycle}
              </Badge>
              {plant.indoor ? <Badge tone="sky">Grows indoors</Badge> : null}
              {data.plantingStatus ? (
                <Badge
                  tone={data.plantingStatus === 'in-season' ? 'green' : 'amber'}
                >
                  <CalendarDays className="size-3" aria-hidden />
                  {data.plantingStatus === 'in-season'
                    ? 'In season now'
                    : 'Planting starts soon'}
                </Badge>
              ) : null}
            </div>
            <h1 className="mt-3 font-serif text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">
              {plant.commonName}
            </h1>
            <p className="mt-1 text-sm italic text-stone-500">
              {plant.scientificName}
            </p>

            {poisonous ? (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-950">
                <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  This plant is flagged poisonous to{' '}
                  {plant.poisonousToHumans && plant.poisonousToPets
                    ? 'humans and pets'
                    : plant.poisonousToHumans
                      ? 'humans'
                      : 'pets'}
                  . Keep it clear of children and animals.
                </span>
              </div>
            ) : null}

            <div className="mt-5 flex flex-wrap gap-2">
              <Link
                to="/plants/new"
                search={{ catalog: plant.slug }}
                className="btn-primary"
              >
                <Plus className="size-4" aria-hidden />
                I’m growing this
              </Link>
              <Link to="/catalog" className="btn-secondary">
                Compare others
              </Link>
            </div>
          </div>

          {plant.imageUrl ? (
            <figure className="relative min-h-48 bg-stone-100">
              <img
                src={plant.imageUrl}
                alt={`${plant.commonName} reference photo`}
                className="h-full w-full object-cover"
              />
              {plant.imageAttribution || plant.imageLicense ? (
                <figcaption className="absolute inset-x-0 bottom-0 bg-stone-900/70 px-3 py-1.5 text-[11px] text-stone-100">
                  {plant.imageAttribution ?? 'Reference photo'}
                  {plant.imageLicense ? ` · ${plant.imageLicense}` : ''}
                </figcaption>
              ) : null}
            </figure>
          ) : null}
        </div>
      </div>

      {garden && fit && fitCopy ? (
        <div className={`mt-5 rounded-2xl border px-4 py-3 ${fitTone[fit]}`}>
          <div className="flex flex-wrap items-center gap-2">
            <ZoneFitBadge fit={fit} />
            <span className="text-sm font-medium">
              {fitCopy.message}
            </span>
          </div>
          <p className="mt-1 text-xs opacity-80">
            Your garden: {garden.name} · about{' '}
            {formatTempC(garden.minWinterTempC)} in winter · {garden.zoneLabel}
          </p>
        </div>
      ) : (
        <div className="mt-5 flex items-center gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950">
          <TriangleAlert className="size-4" aria-hidden />
          Set up your garden to see whether this plant suits your winters.
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section className="card p-5 sm:p-6">
          <PageHeader title="The full profile" />
          <PlantProfile
            detail={plant}
            hemisphere={data.hemisphere}
            companions={{
              good: data.goodCompanions,
              bad: data.badCompanions,
            }}
          />
        </section>

        <aside className="space-y-4">
          <div className="card p-5">
            <h2 className="flex items-center gap-2 font-semibold text-stone-900">
              <Check className="size-4 text-emerald-700" aria-hidden />
              At a glance
            </h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-stone-500">Planting window</dt>
                <dd className="text-right font-medium text-stone-800">
                  {data.season || 'Not set'}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-stone-500">Water</dt>
                <dd className="text-right font-medium text-stone-800">
                  {plant.waterEveryDays
                    ? `Every ${plant.waterEveryDays} days`
                    : 'Not set'}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-stone-500">Feeding</dt>
                <dd className="text-right font-medium text-stone-800">
                  {plant.fertEveryWeeks
                    ? `Every ${plant.fertEveryWeeks} weeks`
                    : 'Not set'}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-stone-500">Cold tolerance</dt>
                <dd className="text-right font-medium text-stone-800">
                  {plant.minTempC === null
                    ? 'Unknown'
                    : `to ${formatTempC(plant.minTempC)}`}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-stone-100/70 p-5 text-sm text-stone-700">
            <h2 className="font-semibold text-stone-900">How fit is decided</h2>
            <p className="mt-2">
              Fleur compares the coldest winter temperature for your garden
              with the plant’s rated cold tolerance. Indoor plants skip the
              frost check entirely.
            </p>
            <p className="mt-2">
              Unknown tolerance stays “unknown” — never a false “good fit”.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
