import { useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import { Compass, Thermometer } from 'lucide-react'
import { COUNTRIES, COUNTRY_CODES, formatTempC } from '#/lib/zones'
import type { CountryCode, Garden } from '#/lib/types'
import { saveGardenFn } from '#/server/api'
import { Field, Notice } from './ui'

export function GardenForm({
  initial,
  mode = 'settings',
}: {
  initial: Garden | null
  mode?: 'setup' | 'settings'
}) {
  const router = useRouter()
  const initialCountry = initial?.country ?? 'AU'
  const [country, setCountry] = useState<CountryCode>(initialCountry)
  const [name, setName] = useState(initial?.name ?? 'My garden')
  const [locationLabel, setLocationLabel] = useState(
    initial?.locationLabel ?? '',
  )
  const [zoneBandId, setZoneBandId] = useState(() => {
    if (!initial) return ''
    return (
      COUNTRIES[initial.country].zoneBands.find(
        (band) => band.label === initial.zoneLabel,
      )?.id ?? ''
    )
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const bands = COUNTRIES[country].zoneBands

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    setSaved(false)
    try {
      await saveGardenFn({
        data: { country, name, locationLabel, zoneBandId },
      })
      setSaved(true)
      await router.invalidate()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Country" htmlFor="garden-country">
          <select
            id="garden-country"
            className="field"
            value={country}
            onChange={(event) => {
              setCountry(event.target.value as CountryCode)
              setZoneBandId('')
            }}
          >
            {COUNTRY_CODES.map((code) => (
              <option key={code} value={code}>
                {COUNTRIES[code].name}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Garden name"
          htmlFor="garden-name"
          hint="Just for you — “Back yard”, “Balcony”, anything."
        >
          <input
            id="garden-name"
            className="field"
            required
            maxLength={80}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
      </div>

      <Field
        label="Where is it?"
        htmlFor="garden-location"
        hint="Optional free text, e.g. “Back yard, Adelaide”."
      >
        <input
          id="garden-location"
          className="field"
          maxLength={120}
          value={locationLabel}
          onChange={(event) => setLocationLabel(event.target.value)}
          placeholder="Back yard, Adelaide"
        />
      </Field>

      <fieldset>
        <legend className="label flex items-center gap-1.5">
          <Thermometer className="size-4 text-emerald-700" aria-hidden />
          How cold do your winters get?
        </legend>
        <p className="mb-3 text-xs leading-relaxed text-stone-500">
          A hardiness zone is just a measure of the coldest winter temperatures
          your garden sees. Pick the closest one — you can change it later.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {bands.map((band) => (
            <label
              key={band.id}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-3 transition ${
                zoneBandId === band.id
                  ? 'border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600'
                  : 'border-stone-300 bg-white hover:border-stone-400'
              }`}
            >
              <input
                type="radio"
                name="zone-band"
                value={band.id}
                required
                checked={zoneBandId === band.id}
                onChange={() => setZoneBandId(band.id)}
                className="mt-1 accent-emerald-700"
              />
              <span>
                <span className="block text-sm font-medium text-stone-900">
                  {band.label}
                </span>
                <span className="mt-0.5 block text-xs text-stone-500">
                  Stored as about {formatTempC(band.tempC)} in winter
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {error ? <Notice kind="error">{error}</Notice> : null}
      {saved ? (
        <Notice kind="success">
          Garden saved. Zone checks and planting windows are now set for{' '}
          {COUNTRIES[country].name}.
        </Notice>
      ) : null}

      <div className="flex items-center gap-2">
        <button type="submit" className="btn-primary" disabled={saving}>
          <Compass className="size-4" aria-hidden />
          {saving
            ? 'Saving…'
            : mode === 'setup'
              ? 'Set up my garden'
              : 'Save garden'}
        </button>
        {mode === 'settings' ? (
          <span className="text-xs text-stone-500">
            Changes apply everywhere, including zone fit badges.
          </span>
        ) : null}
      </div>
    </form>
  )
}
