import type { ComponentType, ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import {
  Activity,
  Bug,
  CalendarRange,
  Droplets,
  Flower2,
  Heart,
  Leaf,
  PawPrint,
  Ruler,
  Scissors,
  ShieldAlert,
  Sprout,
  Sun,
  Thermometer,
  Utensils,
  Waves,
} from 'lucide-react'
import type { CompanionRef } from '#/lib/companions'
import { monthName } from '#/lib/date'
import type {
  Hemisphere,
  PlantDetail,
  PlantingWindow,
} from '#/lib/types'
import { Badge, DetailRow, SafetyBadges } from './ui'

function windowsText(windows: PlantingWindow[]): string {
  return windows
    .map((window) => `${monthName(window.start)}–${monthName(window.end)}`)
    .join(', ')
}

function Fact({
  icon: Icon,
  label,
  children,
}: {
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
  label: string
  children: ReactNode
}) {
  return (
    <div className="flex gap-3 rounded-xl bg-stone-50 px-3 py-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden />
      <div className="min-w-0">
        <div className="text-xs font-medium tracking-wide text-stone-500 uppercase">
          {label}
        </div>
        <div className="text-sm text-stone-800">{children}</div>
      </div>
    </div>
  )
}

export function SafetyPanel({ detail }: { detail: PlantDetail }) {
  const human = detail.poisonousToHumans
  const pets = detail.poisonousToPets
  const poisonous = human === true || pets === true
  const unknown = human === null || pets === null

  if (poisonous) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-red-950">
          <ShieldAlert className="size-4" aria-hidden />
          Safety warning
        </div>
        <ul className="mt-1 space-y-1 text-sm text-red-900">
          {human ? (
            <li className="flex items-start gap-1.5">
              <Heart className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              Poisonous to humans — don’t eat any part unless the profile says
              it’s edible, and wash hands after handling.
            </li>
          ) : null}
          {pets ? (
            <li className="flex items-start gap-1.5">
              <PawPrint className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              Poisonous to pets — keep it out of reach of cats, dogs and other
              animals.
            </li>
          ) : null}
        </ul>
        {unknown ? (
          <p className="mt-2 text-xs text-red-900/80">
            Not confirmed for{' '}
            {human === null && pets === null
              ? 'humans or pets'
              : human === null
                ? 'humans'
                : 'pets'}
            . Treat that as unknown, not safe.
          </p>
        ) : null}
        <div className="mt-2 flex flex-wrap gap-1.5">
          <SafetyBadges detail={detail} />
        </div>
      </div>
    )
  }
  if (unknown) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-amber-950">
          <ShieldAlert className="size-4" aria-hidden />
          Toxicity not confirmed
        </div>
        <p className="mt-1 text-sm text-amber-900">
          We only mark a plant safe when a source states it. Treat unknown
          plants with care: don’t eat them and keep them away from pets and
          children until you’ve checked a reliable local source.
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <SafetyBadges detail={detail} />
        </div>
      </div>
    )
  }
  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-emerald-950">
        <Leaf className="size-4" aria-hidden />
        No known toxicity to humans or pets
      </div>
      <p className="mt-1 text-sm text-emerald-900">
        Sources list this plant as not poisonous. Edibility is separate — check
        the traits below before eating any part.
      </p>
    </div>
  )
}

export function PlantingFacts({
  detail,
  hemisphere,
}: {
  detail: PlantDetail
  hemisphere: Hemisphere
}) {
  const nh = windowsText(detail.plantingMonthsNh)
  const sh = windowsText(detail.plantingMonthsSh)
  if (!nh && !sh) return null
  return (
    <dl>
      {nh ? (
        <DetailRow
          label={`Northern hemisphere${hemisphere === 'N' ? ' (yours)' : ''}`}
          value={nh}
        />
      ) : null}
      {sh ? (
        <DetailRow
          label={`Southern hemisphere${hemisphere === 'S' ? ' (yours)' : ''}`}
          value={sh}
        />
      ) : null}
    </dl>
  )
}

export function PlantProfile({
  detail,
  hemisphere,
  companions,
}: {
  detail: PlantDetail
  hemisphere: Hemisphere
  companions?: { good: CompanionRef[]; bad: CompanionRef[] }
}) {
  const watering = detail.waterEveryDays
    ? `Every ${detail.waterEveryDays} day${detail.waterEveryDays === 1 ? '' : 's'}`
    : null
  const feeding = detail.fertEveryWeeks
    ? `Every ${detail.fertEveryWeeks} week${detail.fertEveryWeeks === 1 ? '' : 's'}`
    : null
  const pruning = detail.pruningMonths.length
    ? detail.pruningMonths.map(monthName).join(', ')
    : null

  return (
    <div className="space-y-6">
      {detail.description ? (
        <p className="text-sm leading-relaxed text-stone-700">
          {detail.description}
        </p>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-2">
        {detail.sunlight ? (
          <Fact icon={Sun} label="Sunlight">
            {detail.sunlight}
          </Fact>
        ) : null}
        {watering ? (
          <Fact icon={Droplets} label="Water">
            {watering}
            {detail.wateringBenchmark
              ? ` · benchmark ${detail.wateringBenchmark}`
              : ''}
          </Fact>
        ) : null}
        {feeding ? (
          <Fact icon={Sprout} label="Feeding">
            {feeding}
            {detail.fertNote ? ` · ${detail.fertNote}` : ''}
          </Fact>
        ) : null}
        {pruning ? (
          <Fact icon={Scissors} label="Pruning">
            {pruning}
            {detail.pruningCountNote ? ` · ${detail.pruningCountNote}` : ''}
          </Fact>
        ) : null}
        {detail.maintenance ? (
          <Fact icon={Activity} label="Maintenance">
            {detail.maintenance}
          </Fact>
        ) : null}
        {detail.careLevel ? (
          <Fact icon={Heart} label="Care level">
            {detail.careLevel}
          </Fact>
        ) : null}
        {detail.growthRate ? (
          <Fact icon={Waves} label="Growth rate">
            {detail.growthRate}
          </Fact>
        ) : null}
        {detail.soil ? (
          <Fact icon={Leaf} label="Soil">
            {detail.soil}
          </Fact>
        ) : null}
        {detail.dimensions ? (
          <Fact icon={Ruler} label="Size">
            {detail.dimensions}
          </Fact>
        ) : null}
        {detail.minTempC !== null ? (
          <Fact icon={Thermometer} label="Cold tolerance">
            Rated to {detail.minTempC}°C
            {detail.maxTempC !== null
              ? ` · prefers winters below ${detail.maxTempC}°C`
              : ''}
          </Fact>
        ) : null}
      </div>

      <div>
        <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-stone-900">
          <CalendarRange className="size-4 text-emerald-700" aria-hidden />
          Planting, flowers & harvest
        </h3>
        <dl>
          <DetailRow
            label="Lifespan"
            value={
              detail.cycle
                ? detail.cycle.charAt(0).toUpperCase() + detail.cycle.slice(1)
                : null
            }
          />
          <DetailRow label="Flowering" value={detail.floweringSeason} />
          <DetailRow label="Harvest" value={detail.harvestSeason} />
        </dl>
        <PlantingFacts detail={detail} hemisphere={hemisphere} />
      </div>

      <div>
        <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-stone-900">
          <Utensils className="size-4 text-emerald-700" aria-hidden />
          Traits
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {detail.edibleFruit ? <Badge tone="green">Edible fruit</Badge> : null}
          {detail.edibleLeaf ? <Badge tone="green">Edible leaves</Badge> : null}
          {detail.medicinal ? <Badge tone="violet">Medicinal use</Badge> : null}
          {detail.droughtTolerant ? (
            <Badge tone="sky">Drought tolerant</Badge>
          ) : null}
          {detail.saltTolerant ? <Badge tone="sky">Salt tolerant</Badge> : null}
          {detail.indoor ? <Badge tone="sky">Grows indoors</Badge> : null}
          {detail.attracts.map((item) => (
            <Badge key={`attracts-${item}`} tone="amber">
              Attracts {item.toLowerCase()}
            </Badge>
          ))}
          {detail.propagation.map((item) => (
            <Badge key={`propagation-${item}`} tone="stone">
              Propagate: {item}
            </Badge>
          ))}
          {detail.edibleFruit === false &&
          detail.edibleLeaf === false &&
          detail.medicinal === false &&
          detail.attracts.length === 0 &&
          detail.propagation.length === 0 ? (
            <span className="text-sm text-stone-500">No trait data yet.</span>
          ) : null}
        </div>
      </div>

      <SafetyPanel detail={detail} />

      {detail.commonProblems.length > 0 ? (
        <div>
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-stone-900">
            <Bug className="size-4 text-emerald-700" aria-hidden />
            Common problems
          </h3>
          <ul className="space-y-2">
            {detail.commonProblems.map((problem) => (
              <li
                key={problem.name}
                className="rounded-xl border border-stone-200 px-3 py-2.5"
              >
                <div className="text-sm font-medium text-stone-900">
                  {problem.name}
                </div>
                <p className="mt-0.5 text-sm text-stone-600">{problem.fix}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {companions &&
      (companions.good.length > 0 || companions.bad.length > 0) ? (
        <div>
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-stone-900">
            <Flower2 className="size-4 text-emerald-700" aria-hidden />
            Companion planting
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2.5">
              <div className="text-xs font-semibold tracking-wide text-emerald-900 uppercase">
                Good neighbours
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {companions.good.length > 0 ? (
                  companions.good.map((companion) => (
                    <Link
                      key={companion.slug}
                      to="/catalog/$slug"
                      params={{ slug: companion.slug }}
                      className="badge bg-white text-emerald-900 ring-1 ring-emerald-200 hover:bg-emerald-100"
                    >
                      {companion.name}
                    </Link>
                  ))
                ) : (
                  <span className="text-sm text-emerald-900/70">
                    None listed.
                  </span>
                )}
              </div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-2.5">
              <div className="text-xs font-semibold tracking-wide text-amber-900 uppercase">
                Keep apart
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {companions.bad.length > 0 ? (
                  companions.bad.map((companion) => (
                    <Link
                      key={companion.slug}
                      to="/catalog/$slug"
                      params={{ slug: companion.slug }}
                      className="badge bg-white text-amber-900 ring-1 ring-amber-200 hover:bg-amber-100"
                    >
                      {companion.name}
                    </Link>
                  ))
                ) : (
                  <span className="text-sm text-amber-900/70">
                    None listed.
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
