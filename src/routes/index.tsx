import { useState } from 'react'
import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import {
  ArrowRight,
  Camera,
  CalendarDays,
  Check,
  Droplets,
  Heart,
  Plus,
  Sprout,
  TriangleAlert,
} from 'lucide-react'
import { formatDate } from '#/lib/date'
import type { DueItem } from '#/lib/types'
import { addCareEventFn, getDashboardFn } from '#/server/api'
import { GardenForm } from '#/components/garden-form'
import {
  Badge,
  EmptyState,
  GardenChip,
  PageHeader,
  SectionHeading,
} from '#/components/ui'

export const Route = createFileRoute('/')({
  component: Dashboard,
  loader: () => getDashboardFn(),
})

function DueRow({ item }: { item: DueItem }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function markDone() {
    setBusy(true)
    setError(null)
    try {
      await addCareEventFn({
        data: { plantId: item.plantId, kind: item.kind, note: '' },
      })
      await router.invalidate()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save')
    } finally {
      setBusy(false)
    }
  }

  const Icon = item.kind === 'water' ? Droplets : Sprout

  return (
    <li className="flex flex-wrap items-center gap-3 border-b border-stone-100 py-3 last:border-0">
      <span
        className={`flex size-9 shrink-0 items-center justify-center rounded-full ${
          item.kind === 'water'
            ? 'bg-sky-100 text-sky-700'
            : 'bg-emerald-100 text-emerald-700'
        }`}
      >
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <Link
          to="/plants/$id"
          params={{ id: String(item.plantId) }}
          className="font-medium text-stone-900 hover:text-emerald-800"
        >
          {item.plantName}
        </Link>
        <div className="text-xs text-stone-500">
          {item.kind === 'water' ? 'Water' : 'Fertilise'} · was due{' '}
          {formatDate(item.dueDate)}
          {item.overdueDays > 0
            ? ` · ${item.overdueDays} day${item.overdueDays === 1 ? '' : 's'} late`
            : ''}
        </div>
        {error ? <p className="mt-1 text-xs text-red-700">{error}</p> : null}
      </div>
      {item.overdueDays > 0 ? (
        <Badge tone="amber">{item.overdueDays}d overdue</Badge>
      ) : (
        <Badge tone="sky">Due today</Badge>
      )}
      <button
        type="button"
        className="btn-secondary px-3 py-1.5 text-xs"
        onClick={markDone}
        disabled={busy}
      >
        <Check className="size-3.5" aria-hidden />
        {busy ? 'Saving…' : item.kind === 'water' ? 'Watered' : 'Fed'}
      </button>
    </li>
  )
}

function Dashboard() {
  const data = Route.useLoaderData()

  if (!data.garden) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Welcome to Fleur"
          description="A quiet little garden journal. First, tell us where you garden so care and planting advice fits your climate."
        />
        <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
          <section className="card p-5 sm:p-6">
            <SectionHeading icon={Sprout} title="Set up your garden" />
            <GardenForm initial={null} mode="setup" />
          </section>
          <aside className="space-y-4">
            <div className="card p-5">
              <h2 className="font-semibold text-stone-900">What you get</h2>
              <ul className="mt-3 space-y-3 text-sm text-stone-600">
                <li className="flex gap-2">
                  <Droplets className="mt-0.5 size-4 shrink-0 text-sky-700" aria-hidden />
                  A dashboard that says what to water and feed today.
                </li>
                <li className="flex gap-2">
                  <Camera className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden />
                  A photo timeline for every plant, all in one database.
                </li>
                <li className="flex gap-2">
                  <CalendarDays className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden />
                  Replant reminders for the annuals you love.
                </li>
              </ul>
            </div>
            <div className="rounded-2xl bg-emerald-800 p-5 text-emerald-50">
              <h2 className="font-semibold">Works offline</h2>
              <p className="mt-2 text-sm text-emerald-100">
                Everything runs from {data.catalogCount} curated plants built
                into the app. Live lookups are optional and need no key to
                start.
              </p>
            </div>
          </aside>
        </div>
      </div>
    )
  }

  const nothingDue = data.due.length === 0

  return (
    <div className="space-y-6">
      <PageHeader
        title={data.garden.name}
        description={
          <div className="flex flex-col gap-1">
            <GardenChip
              name={data.garden.locationLabel || 'Home garden'}
              zoneLabel={data.garden.zoneLabel}
            />
            <span>Today is {formatDate(data.today)}.</span>
          </div>
        }
        actions={
          <>
            <Link to="/catalog" className="btn-secondary">
              Browse catalog
            </Link>
            <Link to="/plants/new" className="btn-primary">
              <Plus className="size-4" aria-hidden />
              Log a plant
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Plants tracked" value={data.plantCount} />
        <Stat
          label="Due today"
          value={data.due.length}
          tone={data.due.length > 0 ? 'amber' : undefined}
        />
        <Stat label="Replant window" value={data.replant.length} />
        <Stat
          label="Companion notes"
          value={data.companionWarnings}
          tone={data.companionWarnings > 0 ? 'amber' : undefined}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="card p-5">
            <SectionHeading
              icon={Droplets}
              title="Care due"
              actions={
                nothingDue ? (
                  <Badge tone="green">
                    <Check className="size-3" aria-hidden /> All done
                  </Badge>
                ) : (
                  <Badge tone="amber">{data.due.length} waiting</Badge>
                )
              }
            />
            {nothingDue ? (
              <p className="py-4 text-sm text-stone-600">
                Nothing needs watering or feeding today. Enjoy the garden.
              </p>
            ) : (
              <ul>
                {data.due.map((item) => (
                  <DueRow
                    key={`${item.plantId}-${item.kind}`}
                    item={item}
                  />
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5">
            <SectionHeading
              icon={CalendarDays}
              title="Time to replant"
              actions={
                <Badge tone={data.replant.length > 0 ? 'green' : 'stone'}>
                  {data.replant.length > 0
                    ? `${data.replant.length} suggestion${data.replant.length === 1 ? '' : 's'}`
                    : 'Quiet for now'}
                </Badge>
              }
            />
            {data.replant.length === 0 ? (
              <p className="py-4 text-sm text-stone-600">
                No annuals are in their planting window right now. Fleur will
                remind you when one starts.
              </p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {data.replant.map((item) => (
                  <li
                    key={item.plantId}
                    className="flex flex-wrap items-center gap-3 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 font-medium text-stone-900">
                        {item.favourite ? (
                          <Heart
                            className="size-3.5 fill-rose-500 text-rose-500"
                            aria-label="Favourite"
                          />
                        ) : null}
                        <Link
                          to="/plants/$id"
                          params={{ id: String(item.plantId) }}
                          className="hover:text-emerald-800"
                        >
                          {item.plantName}
                        </Link>
                      </div>
                      <div className="mt-0.5 text-xs text-stone-500">
                        {item.finished ? 'Finished last season · ' : ''}
                        Planting window {item.season}
                      </div>
                    </div>
                    <Badge
                      tone={item.status === 'in-season' ? 'green' : 'amber'}
                    >
                      {item.status === 'in-season'
                        ? 'In season now'
                        : 'Starts within 30 days'}
                    </Badge>
                    <Link
                      to="/catalog/$slug"
                      params={{ slug: item.slug }}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      Profile
                      <ArrowRight className="size-3" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-6">
          {data.companionWarnings > 0 ? (
            <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-amber-950">
                <TriangleAlert className="size-4" aria-hidden />
                {data.companionWarnings} companion note
                {data.companionWarnings === 1 ? '' : 's'}
              </h2>
              <p className="mt-1 text-sm text-amber-900">
                Some plants you’re growing don’t grow well together. It’s only
                a note — nothing is blocked.
              </p>
              <Link
                to="/plants"
                className="mt-2 inline-flex text-sm font-semibold text-amber-950 underline underline-offset-2"
              >
                See the plants
              </Link>
            </section>
          ) : null}

          <section className="card p-5">
            <SectionHeading icon={Sprout} title="Recent activity" />
            {data.recentCare.length === 0 ? (
              <p className="py-2 text-sm text-stone-600">
                No care logged yet. Watering and feeding will show up here.
              </p>
            ) : (
              <ol className="space-y-3">
                {data.recentCare.map((event) => (
                  <li key={event.id} className="flex gap-2.5">
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-stone-100 text-stone-600">
                      {event.kind === 'water' ? (
                        <Droplets className="size-3" aria-hidden />
                      ) : event.kind === 'fertilise' ? (
                        <Sprout className="size-3" aria-hidden />
                      ) : (
                        <Camera className="size-3" aria-hidden />
                      )}
                    </span>
                    <div className="min-w-0 text-sm">
                      <span className="text-stone-800">
                        {event.kind === 'water'
                          ? 'Watered'
                          : event.kind === 'fertilise'
                            ? 'Fed'
                            : 'Noted'}{' '}
                        <Link
                          to="/plants/$id"
                          params={{ id: String(event.plantId) }}
                          className="font-medium hover:text-emerald-800"
                        >
                          {event.plantName}
                        </Link>
                      </span>
                      <div className="text-xs text-stone-500">
                        {formatDate(event.at)}
                        {event.note ? ` · ${event.note}` : ''}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {data.plantCount === 0 ? (
            <EmptyState
              title="Your garden is empty"
              action={
                <Link to="/plants/new" className="btn-primary">
                  <Plus className="size-4" aria-hidden />
                  Log your first plant
                </Link>
              }
            >
              Pick something from the beginner catalog or add a plant you
              already grow.
            </EmptyState>
          ) : (
            <div className="card p-5">
              <h2 className="font-semibold text-stone-900">Quick links</h2>
              <div className="mt-3 flex flex-col gap-2 text-sm">
                <Link
                  to="/plants"
                  className="inline-flex items-center justify-between rounded-lg px-2 py-1.5 text-stone-700 hover:bg-stone-100"
                >
                  All logged plants
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
                <Link
                  to="/catalog"
                  className="inline-flex items-center justify-between rounded-lg px-2 py-1.5 text-stone-700 hover:bg-stone-100"
                >
                  What can I grow?
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
                <Link
                  to="/settings"
                  className="inline-flex items-center justify-between rounded-lg px-2 py-1.5 text-stone-700 hover:bg-stone-100"
                >
                  Garden settings
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string
  value: number
  tone?: 'amber'
}) {
  return (
    <div className="card px-4 py-3">
      <div
        className={`text-2xl font-bold tabular-nums ${
          tone === 'amber' ? 'text-amber-800' : 'text-stone-900'
        }`}
      >
        {value}
      </div>
      <div className="text-xs font-medium tracking-wide text-stone-500 uppercase">
        {label}
      </div>
    </div>
  )
}
