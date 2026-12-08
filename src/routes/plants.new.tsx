import { useState } from 'react'
import {
  Link,
  createFileRoute,
  useNavigate,
  useRouter,
} from '@tanstack/react-router'
import {
  ArrowLeft,
  Camera,
  Check,
  Droplets,
  Heart,
  Info,
  Loader2,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  Sprout,
  Thermometer,
} from 'lucide-react'
import type { CatalogPlant, PlantDetail, ZoneFit } from '#/lib/types'
import { mergeDetail } from '#/lib/details'
import { zoneFit, zoneFitCopy } from '#/lib/zones'
import { readFileBase64 } from '#/lib/browser'
import {
  createPlantFn,
  enrichPlantFn,
  listCatalogFn,
  setPacketPhotoFn,
} from '#/server/api'
import {
  Badge,
  Field,
  Notice,
  PageHeader,
  SafetyBadges,
  ZoneFitBadge,
} from '#/components/ui'
import { PlantProfile } from '#/components/plant-profile'

type IndoorChoice = 'unknown' | 'indoor' | 'outdoor'

function indoorToBool(choice: IndoorChoice): boolean | null {
  if (choice === 'indoor') return true
  if (choice === 'outdoor') return false
  return null
}

function boolToIndoor(value: boolean | null | undefined): IndoorChoice {
  if (value === true) return 'indoor'
  if (value === false) return 'outdoor'
  return 'unknown'
}

export const Route = createFileRoute('/plants/new')({
  component: NewPlantPage,
  validateSearch: (search: Record<string, unknown>): { catalog?: string } => ({
    catalog: typeof search.catalog === 'string' ? search.catalog : undefined,
  }),
  loader: () => listCatalogFn(),
})

function NewPlantPage() {
  const data = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = useNavigate()
  const router = useRouter()

  const initialCatalog =
    data.catalog.find((plant) => plant.slug === search.catalog) ?? null

  const [selectedId, setSelectedId] = useState<number | null>(
    initialCatalog?.id ?? null,
  )
  const [manual, setManual] = useState(false)
  const [query, setQuery] = useState('')
  const [name, setName] = useState(initialCatalog?.commonName ?? '')
  const [plantedAt, setPlantedAt] = useState(data.today)
  const [spot, setSpot] = useState('')
  const [indoor, setIndoor] = useState<IndoorChoice>(
    boolToIndoor(initialCatalog?.indoor),
  )
  const [waterDays, setWaterDays] = useState(
    initialCatalog?.waterEveryDays?.toString() ?? '',
  )
  const [fertWeeks, setFertWeeks] = useState(
    initialCatalog?.fertEveryWeeks?.toString() ?? '',
  )
  const [notes, setNotes] = useState('')
  const [favourite, setFavourite] = useState(false)
  const [draft, setDraft] = useState<PlantDetail | null>(null)
  const [lookupQuery, setLookupQuery] = useState('')
  const [lookupBusy, setLookupBusy] = useState(false)
  const [lookupNotices, setLookupNotices] = useState<string[]>([])
  const [lookupSources, setLookupSources] = useState<string[]>([])
  const [packetFile, setPacketFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const selected =
    data.catalog.find((plant) => plant.id === selectedId) ?? null
  const detail = mergeDetail(selected, draft)
  const indoorValue = indoorToBool(indoor)
  const fit: ZoneFit | null = data.garden
    ? zoneFit(
        data.garden.minWinterTempC,
        detail?.minTempC ?? null,
        detail?.maxTempC ?? null,
        indoorValue,
      )
    : null
  const fitCopy =
    fit && data.garden
      ? zoneFitCopy(
          fit,
          data.garden.minWinterTempC,
          detail?.minTempC ?? null,
          detail?.maxTempC ?? null,
        )
      : null

  function pickCatalog(plant: CatalogPlant) {
    setSelectedId(plant.id)
    setManual(false)
    setDraft(null)
    setName(plant.commonName)
    setWaterDays(plant.waterEveryDays?.toString() ?? '')
    setFertWeeks(plant.fertEveryWeeks?.toString() ?? '')
    setIndoor(boolToIndoor(plant.indoor))
    setLookupNotices([])
    setLookupSources([])
  }

  function chooseManual() {
    setSelectedId(null)
    setManual(true)
    setDraft(null)
    setName('')
    setWaterDays('')
    setFertWeeks('')
    setIndoor('unknown')
    setLookupNotices([])
    setLookupSources([])
  }

  async function lookup() {
    const term = (lookupQuery.trim() || name.trim()).trim()
    if (term.length < 2) {
      setLookupNotices(['Type at least two characters to look up a plant.'])
      return
    }
    setLookupBusy(true)
    setLookupNotices([])
    try {
      const result = await enrichPlantFn({ data: { query: term } })
      setDraft(result.draft)
      setLookupSources(result.sources)
      setLookupNotices(result.notices)
      if (result.draft.commonName) setName(result.draft.commonName)
      if (result.draft.waterEveryDays !== null) {
        setWaterDays(String(result.draft.waterEveryDays))
      }
      if (result.draft.indoor !== null) {
        setIndoor(boolToIndoor(result.draft.indoor))
      }
    } catch (caught) {
      setLookupNotices([
        caught instanceof Error ? caught.message : 'Lookup failed',
      ])
    } finally {
      setLookupBusy(false)
    }
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim()) {
      setError('Give the plant a name first.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const plant = await createPlantFn({
        data: {
          name: name.trim(),
          catalogId: selected?.id ?? null,
          plantedAt,
          spot,
          indoor: indoorValue,
          isFavourite: favourite,
          waterEveryDays: waterDays ? Number(waterDays) : null,
          fertEveryWeeks: fertWeeks ? Number(fertWeeks) : null,
          notes,
          details: selected ? null : draft,
        },
      })
      if (packetFile) {
        await setPacketPhotoFn({
          data: {
            plantId: plant.id,
            contentType: packetFile.type || 'image/jpeg',
            dataBase64: await readFileBase64(packetFile),
          },
        })
      }
      await router.invalidate()
      await navigate({
        to: '/plants/$id',
        params: { id: String(plant.id) },
      })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save')
      setSaving(false)
    }
  }

  const visible = data.catalog.filter((plant) => {
    const needle = query.trim().toLowerCase()
    if (!needle) return true
    return `${plant.commonName} ${plant.scientificName ?? ''}`
      .toLowerCase()
      .includes(needle)
  })

  return (
    <div>
      <Link
        to="/plants"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-emerald-800"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to my plants
      </Link>
      <PageHeader
        title="Log a plant"
        description="Pick a catalog plant for full care data, or add anything else by hand. Your zone check is only advice — you can always save."
      />

      <form
        id="plant-form"
        onSubmit={save}
        className="grid gap-6 lg:grid-cols-[1fr_21rem]"
      >
        <div className="space-y-6">
          <section className="card p-5" aria-labelledby="pick-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="pick-heading"
                className="flex items-center gap-2 font-semibold text-stone-900"
              >
                <Search className="size-4 text-emerald-700" aria-hidden />
                1. Choose a plant
              </h2>
              <button
                type="button"
                onClick={chooseManual}
                className="text-sm font-medium text-emerald-800 underline underline-offset-2"
              >
                Not in the list? Add manually
              </button>
            </div>

            {!manual ? (
              <>
                <div className="relative mt-3">
                  <Search
                    className="pointer-events-none absolute top-2.5 left-3 size-4 text-stone-400"
                    aria-hidden
                  />
                  <label htmlFor="pick-search" className="sr-only">
                    Search the catalog
                  </label>
                  <input
                    id="pick-search"
                    type="search"
                    className="field pl-9"
                    placeholder="Search tomatoes, herbs, flowers…"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </div>
                <div className="mt-3 max-h-72 overflow-y-auto rounded-xl border border-stone-200">
                  {visible.length === 0 ? (
                    <p className="px-3 py-6 text-center text-sm text-stone-500">
                      No match. Use “Add manually” for a custom plant.
                    </p>
                  ) : (
                    <ul className="divide-y divide-stone-100">
                      {visible.map((plant) => {
                        const plantFit = data.garden
                          ? zoneFit(
                              data.garden.minWinterTempC,
                              plant.minTempC,
                              plant.maxTempC,
                              plant.indoor,
                            )
                          : null
                        const checked = selectedId === plant.id
                        return (
                          <li key={plant.id}>
                            <button
                              type="button"
                              onClick={() => pickCatalog(plant)}
                              className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition ${
                                checked
                                  ? 'bg-emerald-50'
                                  : 'hover:bg-stone-50'
                              }`}
                            >
                              <span
                                className={`flex size-5 shrink-0 items-center justify-center rounded-full border ${
                                  checked
                                    ? 'border-emerald-700 bg-emerald-700 text-white'
                                    : 'border-stone-300 bg-white'
                                }`}
                              >
                                {checked ? (
                                  <Check className="size-3" aria-hidden />
                                ) : null}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-medium text-stone-900">
                                  {plant.commonName}
                                </span>
                                <span className="block truncate text-xs text-stone-500">
                                  {plant.category} · {plant.cycle} ·{' '}
                                  {plant.sunlight}
                                </span>
                              </span>
                              {plant.poisonousToHumans === true ||
                              plant.poisonousToPets === true ? (
                                <ShieldAlert
                                  className="size-4 text-red-600"
                                  aria-label="Poisonous"
                                />
                              ) : null}
                              {plantFit ? <ZoneFitBadge fit={plantFit} /> : null}
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>
                {selected ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-950">
                    <Check className="size-4" aria-hidden />
                    <span>
                      Selected <strong>{selected.commonName}</strong> — care
                      cadences and companions prefilled.
                    </span>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="mt-3 space-y-3">
                <Notice kind="info">
                  Manual plant — use the live lookup if you like, or just fill
                  in what you know. Nothing is saved until you press “Save
                  plant”.
                </Notice>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="min-w-0 flex-1">
                    <label htmlFor="lookup-query" className="sr-only">
                      Plant name to look up
                    </label>
                    <input
                      id="lookup-query"
                      className="field"
                      placeholder="Plant name, e.g. “blue flax lily”"
                      value={lookupQuery}
                      onChange={(event) => setLookupQuery(event.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn-secondary shrink-0"
                    onClick={lookup}
                    disabled={lookupBusy}
                  >
                    {lookupBusy ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden />
                    ) : (
                      <Sparkles className="size-4" aria-hidden />
                    )}
                    {lookupBusy ? 'Looking up…' : 'Look up details'}
                  </button>
                </div>
                {lookupSources.length > 0 ? (
                  <p className="text-xs text-stone-500">
                    Sources: {lookupSources.join(' · ')}
                  </p>
                ) : null}
                {lookupNotices.map((notice) => (
                  <Notice key={notice} kind="info">
                    {notice}
                  </Notice>
                ))}
                {draft ? (
                  <div className="rounded-xl border border-stone-200">
                    <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 px-3 py-2">
                      <SafetyBadges detail={draft} />
                      <Badge tone="stone">Prefill preview</Badge>
                    </div>
                    <div className="max-h-96 overflow-y-auto p-4">
                      <PlantProfile
                        detail={draft}
                        hemisphere={data.hemisphere}
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </section>

          <section className="card p-5" aria-labelledby="details-heading">
            <h2
              id="details-heading"
              className="flex items-center gap-2 font-semibold text-stone-900"
            >
              <Sprout className="size-4 text-emerald-700" aria-hidden />
              2. Your plant
            </h2>

            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <Field label="Name" htmlFor="plant-name" className="sm:col-span-2">
                <input
                  id="plant-name"
                  className="field"
                  required
                  maxLength={120}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="e.g. Front porch tomato"
                />
              </Field>
              <Field label="Planted on" htmlFor="plant-date">
                <input
                  id="plant-date"
                  type="date"
                  className="field"
                  required
                  value={plantedAt}
                  onChange={(event) => setPlantedAt(event.target.value)}
                />
              </Field>
              <Field label="Spot or bed" htmlFor="plant-spot" hint="Optional">
                <input
                  id="plant-spot"
                  className="field"
                  maxLength={80}
                  value={spot}
                  onChange={(event) => setSpot(event.target.value)}
                  placeholder="Vegie bed 2"
                />
              </Field>
              <Field
                label="Indoor or outdoor"
                htmlFor="plant-indoor"
                hint="Indoor plants skip the outdoor frost check."
              >
                <select
                  id="plant-indoor"
                  className="field"
                  value={indoor}
                  onChange={(event) =>
                    setIndoor(event.target.value as IndoorChoice)
                  }
                >
                  <option value="unknown">Not sure yet</option>
                  <option value="outdoor">Outdoors</option>
                  <option value="indoor">Indoors</option>
                </select>
              </Field>
              <div className="flex items-end">
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-800 shadow-sm">
                  <input
                    type="checkbox"
                    className="accent-emerald-700"
                    checked={favourite}
                    onChange={(event) => setFavourite(event.target.checked)}
                  />
                  <Heart
                    className={`size-4 ${favourite ? 'fill-rose-500 text-rose-500' : 'text-stone-400'}`}
                    aria-hidden
                  />
                  Favourite
                </label>
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field
                label="Water every (days)"
                htmlFor="plant-water"
                hint="Leave blank for “as needed”."
              >
                <input
                  id="plant-water"
                  type="number"
                  min={1}
                  max={365}
                  className="field"
                  value={waterDays}
                  onChange={(event) => setWaterDays(event.target.value)}
                  placeholder="e.g. 3"
                />
              </Field>
              <Field
                label="Fertilise every (weeks)"
                htmlFor="plant-fert"
                hint="Leave blank for “as needed”."
              >
                <input
                  id="plant-fert"
                  type="number"
                  min={1}
                  max={104}
                  className="field"
                  value={fertWeeks}
                  onChange={(event) => setFertWeeks(event.target.value)}
                  placeholder="e.g. 4"
                />
              </Field>
            </div>

            <div className="mt-4">
              <Field label="Notes" htmlFor="plant-notes" hint="Optional">
                <textarea
                  id="plant-notes"
                  className="field min-h-20"
                  maxLength={4000}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Anything you want to remember — soil mix, where you bought it, quirks…"
                />
              </Field>
            </div>

            <div className="mt-4">
              <Field
                label="Seed packet or plant tag photo"
                htmlFor="plant-packet"
                hint="Optional. Stored with this plant and shown next to its care details — not in the progress timeline."
              >
                <input
                  id="plant-packet"
                  type="file"
                  accept="image/*"
                  className="field py-1.5 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-emerald-900"
                  onChange={(event) =>
                    setPacketFile(event.target.files?.[0] ?? null)
                  }
                />
              </Field>
              {packetFile ? (
                <p className="mt-1 text-xs text-stone-500">
                  {packetFile.name} · will be saved when you press “Save
                  plant”.
                </p>
              ) : null}
            </div>
          </section>

          {error ? <Notice kind="error">{error}</Notice> : null}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="card p-5">
            <h2 className="flex items-center gap-2 font-semibold text-stone-900">
              <Thermometer className="size-4 text-emerald-700" aria-hidden />
              Zone check
            </h2>
            {!data.garden ? (
              <p className="mt-2 text-sm text-stone-600">
                Set up your garden first to compare winter temperatures.{' '}
                <Link to="/settings" className="font-medium underline">
                  Open settings
                </Link>
              </p>
            ) : !detail && !manual ? (
              <p className="mt-2 text-sm text-stone-600">
                Pick a catalog plant to see the fit.
              </p>
            ) : fit && fitCopy ? (
              <div className="mt-2 space-y-2">
                <ZoneFitBadge fit={fit} />
                <p className="text-sm text-stone-700">{fitCopy.message}</p>
                <p className="text-xs text-stone-500">
                  {data.garden.name} · about{' '}
                  {data.garden.minWinterTempC}°C in winter
                </p>
              </div>
            ) : null}
            {indoor === 'indoor' ? (
              <p className="mt-2 flex items-start gap-1.5 text-xs text-sky-800">
                <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                Indoor plant — frost is not a factor.
              </p>
            ) : null}
          </div>

          <div className="card p-5">
            <h2 className="flex items-center gap-2 font-semibold text-stone-900">
              <Droplets className="size-4 text-emerald-700" aria-hidden />
              What happens next
            </h2>
            <ul className="mt-2 space-y-2 text-sm text-stone-600">
              <li>
                Fleur schedules watering and feeding from the cadences you set.
              </li>
              <li>
                You can add progress photos and log care on the plant page.
              </li>
              <li>
                Zone fit and companion notes are advice only — nothing is
                blocked.
              </li>
            </ul>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              className="btn-primary flex-1"
              disabled={saving}
            >
              {saving ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Plus className="size-4" aria-hidden />
              )}
              {saving ? 'Saving…' : 'Save plant'}
            </button>
            <Link to="/plants" className="btn-secondary">
              Cancel
            </Link>
          </div>
          {packetFile ? (
            <p className="flex items-center gap-1.5 text-xs text-stone-500">
              <Camera className="size-3.5" aria-hidden />
              Packet photo will upload with the plant.
            </p>
          ) : null}
        </aside>
      </form>
    </div>
  )
}
