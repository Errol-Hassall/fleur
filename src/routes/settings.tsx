import { createFileRoute } from '@tanstack/react-router'
import { Compass, Database, Thermometer } from 'lucide-react'
import { getGardenFn } from '#/server/api'
import { GardenForm } from '#/components/garden-form'
import { PageHeader } from '#/components/ui'

export const Route = createFileRoute('/settings')({
  component: SettingsPage,
  loader: () => getGardenFn(),
})

function SettingsPage() {
  const garden = Route.useLoaderData()

  return (
    <div>
      <PageHeader
        title="Garden settings"
        description="Country, location and winter conditions. These drive zone checks, hemisphere planting windows and which reference sources are tried first."
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section className="card p-5 sm:p-6">
          <h2 className="mb-4 flex items-center gap-2 font-semibold text-stone-900">
            <Compass className="size-4 text-emerald-700" aria-hidden />
            Your garden
          </h2>
          <GardenForm initial={garden} />
        </section>

        <aside className="space-y-4">
          <div className="card p-5">
            <h2 className="flex items-center gap-2 font-semibold text-stone-900">
              <Thermometer className="size-4 text-emerald-700" aria-hidden />
              How zones work
            </h2>
            <p className="mt-2 text-sm text-stone-600">
              A hardiness zone is a plain measure of the coldest winter
              temperatures you get. Fleur stores the minimum winter temperature
              in °C for your garden and for every plant, then compares them.
            </p>
            <p className="mt-2 text-sm text-stone-600">
              That means adding a new country later is data, not new code. v1
              uses the four Australian frost bands.
            </p>
          </div>

          <div className="card p-5">
            <h2 className="flex items-center gap-2 font-semibold text-stone-900">
              <Database className="size-4 text-emerald-700" aria-hidden />
              Live lookups
            </h2>
            <p className="mt-2 text-sm text-stone-600">
              The app works fully offline from the built-in catalog. If
              <code className="mx-1 rounded bg-stone-100 px-1 py-0.5 text-xs">
                PERENUAL_API_KEY
              </code>
              is configured on the server, manual plants can also pull extra
              care detail and photos. Free-tier limits are respected and
              results are cached locally.
            </p>
            <p className="mt-2 text-sm text-stone-600">
              No key? The lookup button still tries free taxonomy sources and
              degrades cleanly.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
