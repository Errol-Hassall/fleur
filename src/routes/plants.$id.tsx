import { useState } from 'react'
import {
  Link,
  createFileRoute,
  notFound,
  useRouter,
} from '@tanstack/react-router'
import {
  ArrowLeft,
  Camera,
  Check,
  Droplets,
  Heart,
  ImagePlus,
  Leaf,
  Loader2,
  MapPin,
  Pencil,
  Sprout,
  TriangleAlert,
  Upload,
} from 'lucide-react'
import { careDue } from '#/lib/care'
import { formatDate } from '#/lib/date'
import type { CareKind, PlantStatus } from '#/lib/types'
import { readFileBase64 } from '#/lib/browser'
import {
  addCareEventFn,
  addPhotoFn,
  getPlantPageFn,
  setPacketPhotoFn,
  updatePlantFn,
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

export const Route = createFileRoute('/plants/$id')({
  component: PlantPage,
  loader: async ({ params }) => {
    const id = Number(params.id)
    if (!Number.isInteger(id) || id <= 0) throw notFound()
    try {
      return await getPlantPageFn({ data: { id } })
    } catch (error) {
      if (error instanceof Error && error.message === 'Plant not found') {
        throw notFound()
      }
      throw error
    }
  },
})

const statusLabels: Record<PlantStatus, string> = {
  growing: 'Growing',
  finished: 'Finished',
  dead: 'Dead',
}

function PlantPage() {
  const data = Route.useLoaderData()
  const router = useRouter()
  const plant = data.plant
  const detail = data.detail

  const [careNote, setCareNote] = useState('')
  const [careBusy, setCareBusy] = useState<CareKind | null>(null)
  const [careError, setCareError] = useState<string | null>(null)

  const [photoFiles, setPhotoFiles] = useState<FileList | null>(null)
  const [photoCaption, setPhotoCaption] = useState('')
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoError, setPhotoError] = useState<string | null>(null)

  const [packetFile, setPacketFile] = useState<File | null>(null)
  const [packetBusy, setPacketBusy] = useState(false)
  const [packetError, setPacketError] = useState<string | null>(null)

  const [editOpen, setEditOpen] = useState(false)
  const [editName, setEditName] = useState(plant.name)
  const [editSpot, setEditSpot] = useState(plant.spot)
  const [editIndoor, setEditIndoor] = useState(
    plant.indoor === true ? 'indoor' : plant.indoor === false ? 'outdoor' : 'unknown',
  )
  const [editStatus, setEditStatus] = useState<PlantStatus>(plant.status)
  const [editWater, setEditWater] = useState(
    plant.waterEveryDays?.toString() ?? '',
  )
  const [editFert, setEditFert] = useState(
    plant.fertEveryWeeks?.toString() ?? '',
  )
  const [editNotes, setEditNotes] = useState(plant.notes)
  const [editBusy, setEditBusy] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)

  const lastWater = data.careEvents.find((event) => event.kind === 'water')?.at
  const lastFert = data.careEvents.find(
    (event) => event.kind === 'fertilise',
  )?.at
  const waterDue =
    plant.waterEveryDays !== null
      ? careDue(
          lastWater ?? plant.plantedAt,
          plant.waterEveryDays,
          data.today,
        )
      : null
  const fertDue =
    plant.fertEveryWeeks !== null
      ? careDue(
          lastFert ?? plant.plantedAt,
          plant.fertEveryWeeks * 7,
          data.today,
        )
      : null

  async function logCare(kind: CareKind) {
    setCareBusy(kind)
    setCareError(null)
    try {
      await addCareEventFn({
        data: { plantId: plant.id, kind, note: careNote.trim() },
      })
      setCareNote('')
      await router.invalidate()
    } catch (caught) {
      setCareError(caught instanceof Error ? caught.message : 'Could not save')
    } finally {
      setCareBusy(null)
    }
  }

  async function toggleFavourite() {
    setCareError(null)
    try {
      await updatePlantFn({
        data: { id: plant.id, isFavourite: !plant.isFavourite },
      })
      await router.invalidate()
    } catch (caught) {
      setCareError(caught instanceof Error ? caught.message : 'Could not save')
    }
  }

  async function uploadPhotos(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!photoFiles || photoFiles.length === 0) {
      setPhotoError('Choose at least one photo.')
      return
    }
    setPhotoBusy(true)
    setPhotoError(null)
    try {
      for (const file of Array.from(photoFiles)) {
        await addPhotoFn({
          data: {
            plantId: plant.id,
            caption: photoCaption.trim(),
            contentType: file.type || 'image/jpeg',
            dataBase64: await readFileBase64(file),
          },
        })
      }
      setPhotoFiles(null)
      setPhotoCaption('')
      const input = document.getElementById(
        'progress-photos',
      ) as HTMLInputElement | null
      if (input) input.value = ''
      await router.invalidate()
    } catch (caught) {
      setPhotoError(
        caught instanceof Error ? caught.message : 'Could not upload photos',
      )
    } finally {
      setPhotoBusy(false)
    }
  }

  async function uploadPacket(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!packetFile) {
      setPacketError('Choose an image first.')
      return
    }
    setPacketBusy(true)
    setPacketError(null)
    try {
      await setPacketPhotoFn({
        data: {
          plantId: plant.id,
          contentType: packetFile.type || 'image/jpeg',
          dataBase64: await readFileBase64(packetFile),
        },
      })
      setPacketFile(null)
      await router.invalidate()
    } catch (caught) {
      setPacketError(
        caught instanceof Error ? caught.message : 'Could not save that image',
      )
    } finally {
      setPacketBusy(false)
    }
  }

  async function saveEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setEditBusy(true)
    setEditError(null)
    try {
      await updatePlantFn({
        data: {
          id: plant.id,
          name: editName.trim(),
          spot: editSpot,
          indoor:
            editIndoor === 'indoor'
              ? true
              : editIndoor === 'outdoor'
                ? false
                : null,
          status: editStatus,
          waterEveryDays: editWater ? Number(editWater) : null,
          fertEveryWeeks: editFert ? Number(editFert) : null,
          notes: editNotes,
        },
      })
      await router.invalidate()
      setEditOpen(false)
    } catch (caught) {
      setEditError(caught instanceof Error ? caught.message : 'Could not save')
    } finally {
      setEditBusy(false)
    }
  }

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
        title={plant.name}
        description={
          <div className="space-y-1">
            {detail?.scientificName ? (
              <p className="italic">{detail.scientificName}</p>
            ) : null}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500">
              <span className="inline-flex items-center gap-1">
                <Leaf className="size-3" aria-hidden />
                {plant.catalog?.commonName ?? 'Custom plant'}
              </span>
              {plant.spot ? (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3" aria-hidden />
                  {plant.spot}
                </span>
              ) : null}
              <span>Planted {formatDate(plant.plantedAt)}</span>
            </div>
          </div>
        }
        actions={
          <>
            <button
              type="button"
              onClick={toggleFavourite}
              className="btn-secondary"
              aria-pressed={plant.isFavourite}
            >
              <Heart
                className={`size-4 ${
                  plant.isFavourite
                    ? 'fill-rose-500 text-rose-500'
                    : 'text-stone-400'
                }`}
                aria-hidden
              />
              {plant.isFavourite ? 'Favourite' : 'Mark favourite'}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setEditOpen((open) => !open)}
            >
              <Pencil className="size-4" aria-hidden />
              Edit
            </button>
          </>
        }
      />

      <div className="mb-5 flex flex-wrap gap-1.5">
        <Badge
          tone={
            plant.status === 'growing'
              ? 'green'
              : plant.status === 'finished'
                ? 'stone'
                : 'red'
          }
        >
          {statusLabels[plant.status]}
        </Badge>
        {plant.indoor === true ? (
          <Badge tone="sky">Indoors</Badge>
        ) : plant.indoor === false ? (
          <Badge tone="stone">Outdoors</Badge>
        ) : (
          <Badge tone="stone">Indoor/outdoor unknown</Badge>
        )}
        {data.zone ? <ZoneFitBadge fit={data.zone.fit} /> : null}
        <SafetyBadges detail={detail} />
      </div>

      {data.warnings.length > 0 ? (
        <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <div className="flex items-center gap-2 font-semibold">
            <TriangleAlert className="size-4" aria-hidden />
            Companion note
          </div>
          {data.warnings.map((warning) => (
            <p key={warning.plantId} className="mt-1">
              {warning.message}
            </p>
          ))}
          <p className="mt-1 text-xs text-amber-900/80">
            Just a note from the catalog — nothing is blocked.
          </p>
        </div>
      ) : null}

      {data.zone ? (
        <div className="mb-5 rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm text-stone-700">
          <span className="font-medium text-stone-900">
            {data.zone.label}.
          </span>{' '}
          {data.zone.message}
        </div>
      ) : null}

      {editOpen ? (
        <section className="card mb-5 p-5" aria-labelledby="edit-heading">
          <h2
            id="edit-heading"
            className="mb-3 flex items-center gap-2 font-semibold text-stone-900"
          >
            <Pencil className="size-4 text-emerald-700" aria-hidden />
            Edit plant
          </h2>
          <form onSubmit={saveEdit} className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor="edit-name">
              <input
                id="edit-name"
                className="field"
                required
                maxLength={120}
                value={editName}
                onChange={(event) => setEditName(event.target.value)}
              />
            </Field>
            <Field label="Spot or bed" htmlFor="edit-spot">
              <input
                id="edit-spot"
                className="field"
                maxLength={80}
                value={editSpot}
                onChange={(event) => setEditSpot(event.target.value)}
              />
            </Field>
            <Field label="Indoor or outdoor" htmlFor="edit-indoor">
              <select
                id="edit-indoor"
                className="field"
                value={editIndoor}
                onChange={(event) => setEditIndoor(event.target.value)}
              >
                <option value="unknown">Not sure yet</option>
                <option value="outdoor">Outdoors</option>
                <option value="indoor">Indoors</option>
              </select>
            </Field>
            <Field label="Status" htmlFor="edit-status">
              <select
                id="edit-status"
                className="field"
                value={editStatus}
                onChange={(event) =>
                  setEditStatus(event.target.value as PlantStatus)
                }
              >
                <option value="growing">Growing</option>
                <option value="finished">Finished</option>
                <option value="dead">Dead</option>
              </select>
            </Field>
            <Field
              label="Water every (days)"
              htmlFor="edit-water"
              hint="Blank = as needed"
            >
              <input
                id="edit-water"
                type="number"
                min={1}
                max={365}
                className="field"
                value={editWater}
                onChange={(event) => setEditWater(event.target.value)}
              />
            </Field>
            <Field
              label="Fertilise every (weeks)"
              htmlFor="edit-fert"
              hint="Blank = as needed"
            >
              <input
                id="edit-fert"
                type="number"
                min={1}
                max={104}
                className="field"
                value={editFert}
                onChange={(event) => setEditFert(event.target.value)}
              />
            </Field>
            <Field label="Notes" htmlFor="edit-notes" className="sm:col-span-2">
              <textarea
                id="edit-notes"
                className="field min-h-20"
                maxLength={4000}
                value={editNotes}
                onChange={(event) => setEditNotes(event.target.value)}
              />
            </Field>
            {editError ? (
              <div className="sm:col-span-2">
                <Notice kind="error">{editError}</Notice>
              </div>
            ) : null}
            <div className="flex gap-2 sm:col-span-2">
              <button type="submit" className="btn-primary" disabled={editBusy}>
                {editBusy ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Check className="size-4" aria-hidden />
                )}
                {editBusy ? 'Saving…' : 'Save changes'}
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setEditOpen(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_21rem]">
        <div className="space-y-6">
          <section className="card p-5" aria-labelledby="care-heading">
            <h2
              id="care-heading"
              className="flex items-center gap-2 font-semibold text-stone-900"
            >
              <Droplets className="size-4 text-emerald-700" aria-hidden />
              Care now
            </h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl bg-sky-50 px-3 py-2.5 text-sm text-sky-950">
                <div className="font-medium">Water</div>
                <div className="text-xs text-sky-900/80">
                  {plant.waterEveryDays === null
                    ? 'As needed — no schedule'
                    : waterDue
                      ? waterDue.due
                        ? `Due ${formatDate(waterDue.dueDate)}${waterDue.overdueDays > 0 ? ` · ${waterDue.overdueDays}d late` : ''}`
                        : `Next due ${formatDate(waterDue.dueDate)}`
                      : 'No schedule'}
                </div>
              </div>
              <div className="rounded-xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-950">
                <div className="font-medium">Feed</div>
                <div className="text-xs text-emerald-900/80">
                  {plant.fertEveryWeeks === null
                    ? 'As needed — no schedule'
                    : fertDue
                      ? fertDue.due
                        ? `Due ${formatDate(fertDue.dueDate)}${fertDue.overdueDays > 0 ? ` · ${fertDue.overdueDays}d late` : ''}`
                        : `Next due ${formatDate(fertDue.dueDate)}`
                      : 'No schedule'}
                </div>
              </div>
            </div>

            <div className="mt-4">
              <label htmlFor="care-note" className="label">
                Note (optional)
              </label>
              <input
                id="care-note"
                className="field"
                maxLength={500}
                value={careNote}
                onChange={(event) => setCareNote(event.target.value)}
                placeholder="e.g. gave the tomatoes a deep soak"
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-primary"
                onClick={() => logCare('water')}
                disabled={careBusy !== null}
              >
                {careBusy === 'water' ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Droplets className="size-4" aria-hidden />
                )}
                Water now
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => logCare('fertilise')}
                disabled={careBusy !== null}
              >
                {careBusy === 'fertilise' ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Sprout className="size-4" aria-hidden />
                )}
                Fertilise now
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => logCare('note')}
                disabled={careBusy !== null}
              >
                {careBusy === 'note' ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Pencil className="size-4" aria-hidden />
                )}
                Add note
              </button>
            </div>
            {careError ? (
              <div className="mt-3">
                <Notice kind="error">{careError}</Notice>
              </div>
            ) : null}
          </section>

          <section
            className="card p-5 sm:p-6"
            aria-labelledby="profile-heading"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="profile-heading"
                className="font-semibold text-stone-900"
              >
                Plant profile
              </h2>
              {plant.catalog ? (
                <Link
                  to="/catalog/$slug"
                  params={{ slug: plant.catalog.slug }}
                  className="text-sm font-medium text-emerald-800 underline underline-offset-2"
                >
                  Catalog entry
                </Link>
              ) : null}
            </div>
            {detail ? (
              <div className="mt-3">
                <PlantProfile
                  detail={detail}
                  hemisphere={data.hemisphere}
                  companions={{
                    good: data.goodCompanions,
                    bad: data.badCompanions,
                  }}
                />
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                <Notice kind="info">
                  No care profile was saved for this manual plant. Edit it to
                  add schedules, or use the catalog next time.
                </Notice>
                {plant.notes ? (
                  <p className="text-sm text-stone-700">{plant.notes}</p>
                ) : null}
              </div>
            )}
            {detail && plant.notes ? (
              <div className="mt-4 rounded-xl bg-stone-50 px-3 py-2.5">
                <div className="text-xs font-medium tracking-wide text-stone-500 uppercase">
                  Your notes
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm text-stone-800">
                  {plant.notes}
                </p>
              </div>
            ) : null}
          </section>

          <section className="card p-5" aria-labelledby="photos-heading">
            <h2
              id="photos-heading"
              className="flex items-center gap-2 font-semibold text-stone-900"
            >
              <Camera className="size-4 text-emerald-700" aria-hidden />
              Progress photos
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              Photos are dated when you upload them and sorted newest first.
            </p>

            <form onSubmit={uploadPhotos} className="mt-3 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label="Add photos"
                  htmlFor="progress-photos"
                  hint="Multiple files are fine. No size limit."
                >
                  <input
                    id="progress-photos"
                    type="file"
                    accept="image/*"
                    multiple
                    className="field py-1.5 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-emerald-900"
                    onChange={(event) =>
                      setPhotoFiles(event.target.files ?? null)
                    }
                  />
                </Field>
                <Field label="Caption (optional)" htmlFor="photo-caption">
                  <input
                    id="photo-caption"
                    className="field"
                    maxLength={200}
                    value={photoCaption}
                    onChange={(event) => setPhotoCaption(event.target.value)}
                    placeholder="First true leaves"
                  />
                </Field>
              </div>
              {photoError ? <Notice kind="error">{photoError}</Notice> : null}
              <button
                type="submit"
                className="btn-primary"
                disabled={photoBusy}
              >
                {photoBusy ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Upload className="size-4" aria-hidden />
                )}
                {photoBusy ? 'Uploading…' : 'Upload photos'}
              </button>
            </form>

            {data.photos.length === 0 ? (
              <p className="mt-4 rounded-xl bg-stone-50 px-3 py-6 text-center text-sm text-stone-500">
                No progress photos yet.
              </p>
            ) : (
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {data.photos.map((photo) => (
                  <li key={photo.id}>
                    <a
                      href={`/api/photos/${photo.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="group block overflow-hidden rounded-xl border border-stone-200"
                    >
                      <img
                        src={`/api/photos/${photo.id}`}
                        alt={photo.caption || 'Plant progress photo'}
                        loading="lazy"
                        className="aspect-square w-full object-cover transition group-hover:scale-[1.02]"
                      />
                      <div className="px-2 py-1.5">
                        {photo.caption ? (
                          <div className="truncate text-xs font-medium text-stone-800">
                            {photo.caption}
                          </div>
                        ) : null}
                        <div className="text-[11px] text-stone-500">
                          {formatDate(photo.takenAt)}
                        </div>
                      </div>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5" aria-labelledby="history-heading">
            <h2
              id="history-heading"
              className="flex items-center gap-2 font-semibold text-stone-900"
            >
              <Leaf className="size-4 text-emerald-700" aria-hidden />
              Care history
            </h2>
            {data.careEvents.length === 0 ? (
              <p className="mt-2 text-sm text-stone-600">
                No care logged yet. Use the buttons above.
              </p>
            ) : (
              <ol className="mt-3 divide-y divide-stone-100">
                {data.careEvents.map((event) => (
                  <li
                    key={event.id}
                    className="flex items-start gap-2.5 py-2.5"
                  >
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-stone-100 text-stone-600">
                      {event.kind === 'water' ? (
                        <Droplets className="size-3" aria-hidden />
                      ) : event.kind === 'fertilise' ? (
                        <Sprout className="size-3" aria-hidden />
                      ) : (
                        <Pencil className="size-3" aria-hidden />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm text-stone-800">
                        {event.kind === 'water'
                          ? 'Watered'
                          : event.kind === 'fertilise'
                            ? 'Fertilised'
                            : 'Note'}{' '}
                        <span className="text-stone-500">
                          · {formatDate(event.at)}
                        </span>
                      </div>
                      {event.note ? (
                        <p className="text-xs text-stone-600">{event.note}</p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <section className="card p-5" aria-labelledby="packet-heading">
            <h2
              id="packet-heading"
              className="flex items-center gap-2 font-semibold text-stone-900"
            >
              <ImagePlus className="size-4 text-emerald-700" aria-hidden />
              Seed packet / tag
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Kept beside the plant profile so the grower’s instructions are
              always at hand.
            </p>
            {plant.hasPacketImage ? (
              <a
                href={`/api/packet/${plant.id}`}
                target="_blank"
                rel="noreferrer"
                className="mt-3 block overflow-hidden rounded-xl border border-stone-200"
              >
                <img
                  src={`/api/packet/${plant.id}`}
                  alt={`Seed packet or plant tag for ${plant.name}`}
                  className="max-h-72 w-full object-contain bg-stone-50"
                />
              </a>
            ) : (
              <p className="mt-3 rounded-xl bg-stone-50 px-3 py-4 text-center text-sm text-stone-500">
                No packet or tag photo yet.
              </p>
            )}
            <form onSubmit={uploadPacket} className="mt-3 space-y-2">
              <label htmlFor="packet-file" className="sr-only">
                {plant.hasPacketImage
                  ? 'Replace packet photo'
                  : 'Add packet photo'}
              </label>
              <input
                id="packet-file"
                type="file"
                accept="image/*"
                className="field py-1.5 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-emerald-900"
                onChange={(event) =>
                  setPacketFile(event.target.files?.[0] ?? null)
                }
              />
              {packetError ? <Notice kind="error">{packetError}</Notice> : null}
              <button
                type="submit"
                className="btn-secondary w-full"
                disabled={packetBusy || !packetFile}
              >
                {packetBusy ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Upload className="size-4" aria-hidden />
                )}
                {plant.hasPacketImage ? 'Replace photo' : 'Save photo'}
              </button>
            </form>
          </section>

          <section className="card p-5" aria-labelledby="schedule-heading">
            <h2
              id="schedule-heading"
              className="flex items-center gap-2 font-semibold text-stone-900"
            >
              <Droplets className="size-4 text-emerald-700" aria-hidden />
              Schedule
            </h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-stone-500">Water</dt>
                <dd className="font-medium text-stone-800">
                  {plant.waterEveryDays
                    ? `Every ${plant.waterEveryDays} day${plant.waterEveryDays === 1 ? '' : 's'}`
                    : 'As needed'}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-stone-500">Feed</dt>
                <dd className="font-medium text-stone-800">
                  {plant.fertEveryWeeks
                    ? `Every ${plant.fertEveryWeeks} week${plant.fertEveryWeeks === 1 ? '' : 's'}`
                    : 'As needed'}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-stone-500">Planted</dt>
                <dd className="font-medium text-stone-800">
                  {formatDate(plant.plantedAt)}
                </dd>
              </div>
            </dl>
            <button
              type="button"
              className="btn-secondary mt-3 w-full"
              onClick={() => setEditOpen(true)}
            >
              <Pencil className="size-4" aria-hidden />
              Adjust schedule
            </button>
          </section>

          <section className="rounded-2xl bg-emerald-800 p-5 text-emerald-50">
            <h2 className="flex items-center gap-2 font-semibold">
              <Sprout className="size-4" aria-hidden />
              Keep growing
            </h2>
            <p className="mt-2 text-sm text-emerald-100">
              Progress photos build a history you can look back on. One photo a
              week is plenty.
            </p>
            <Link
              to="/plants/new"
              className="btn-secondary mt-3 w-full border-transparent bg-white/10 text-white hover:bg-white/20"
            >
              Log another plant
            </Link>
          </section>
        </aside>
      </div>
    </div>
  )
}
