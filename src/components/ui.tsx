import type { ComponentType, ReactNode } from 'react'
import {
  CircleAlert,
  CircleCheck,
  Info,
  Leaf,
  MapPin,
  Sprout,
} from 'lucide-react'
import type { PlantDetail, ZoneFit } from '#/lib/types'

const tones = {
  green: 'bg-emerald-100 text-emerald-900',
  amber: 'bg-amber-100 text-amber-900',
  red: 'bg-red-100 text-red-900',
  stone: 'bg-stone-100 text-stone-700',
  sky: 'bg-sky-100 text-sky-900',
  violet: 'bg-violet-100 text-violet-900',
} as const

export type Tone = keyof typeof tones

export function Badge({
  tone = 'stone',
  children,
  className = '',
}: {
  tone?: Tone
  children: ReactNode
  className?: string
}) {
  return (
    <span className={`badge ${tones[tone]} ${className}`}>{children}</span>
  )
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
          {title}
        </h1>
        {description ? (
          <div className="mt-2 max-w-2xl text-sm text-stone-600">
            {description}
          </div>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  )
}

export function SectionHeading({
  icon: Icon = Leaf,
  title,
  actions,
}: {
  icon?: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
  title: string
  actions?: ReactNode
}) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-base font-semibold text-stone-900">
        <Icon className="size-4 text-emerald-700" aria-hidden />
        {title}
      </h2>
      {actions}
    </div>
  )
}

export function Field({
  label,
  htmlFor,
  hint,
  children,
  className = '',
}: {
  label: string
  htmlFor?: string
  hint?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <div className={className}>
      <label className="label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint ? (
        <p className="mt-1.5 text-xs leading-relaxed text-stone-500">{hint}</p>
      ) : null}
    </div>
  )
}

export function Notice({
  kind = 'info',
  children,
}: {
  kind?: 'info' | 'success' | 'error'
  children: ReactNode
}) {
  const styles = {
    info: 'border-sky-200 bg-sky-50 text-sky-950',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-950',
    error: 'border-red-200 bg-red-50 text-red-950',
  }[kind]
  const Icon = kind === 'error' ? CircleAlert : kind === 'success' ? CircleCheck : Info
  return (
    <div
      className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-sm ${styles}`}
      role={kind === 'error' ? 'alert' : 'status'}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-10 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
        <Sprout className="size-6" aria-hidden />
      </div>
      <h2 className="text-lg font-semibold text-stone-900">{title}</h2>
      {children ? (
        <div className="max-w-md text-sm text-stone-600">{children}</div>
      ) : null}
      {action}
    </div>
  )
}

export function GardenChip({
  name,
  zoneLabel,
}: {
  name: string
  zoneLabel: string
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-stone-600">
      <span className="inline-flex items-center gap-1.5 font-medium text-stone-800">
        <MapPin className="size-4 text-emerald-700" aria-hidden />
        {name}
      </span>
      <span className="text-stone-300">·</span>
      <span>{zoneLabel}</span>
    </div>
  )
}

const zoneTones: Record<ZoneFit, Tone> = {
  good: 'green',
  tough: 'amber',
  unknown: 'stone',
  indoor: 'sky',
}

const zoneLabels: Record<ZoneFit, string> = {
  good: 'Good fit',
  tough: 'Tough in your zone',
  unknown: 'Unknown fit',
  indoor: 'Indoor plant',
}

export function ZoneFitBadge({ fit }: { fit: ZoneFit }) {
  return (
    <Badge tone={zoneTones[fit]}>
      {fit === 'good' ? (
        <CircleCheck className="size-3" aria-hidden />
      ) : fit === 'tough' ? (
        <CircleAlert className="size-3" aria-hidden />
      ) : null}
      {zoneLabels[fit]}
    </Badge>
  )
}

export function SafetyBadges({ detail }: { detail: PlantDetail | null }) {
  if (!detail) return null
  const human = detail.poisonousToHumans
  const pets = detail.poisonousToPets
  const badges: ReactNode[] = []
  if (human === true) {
    badges.push(
      <Badge key="humans" tone="red">
        Poisonous to humans
      </Badge>,
    )
  }
  if (pets === true) {
    badges.push(
      <Badge key="pets" tone="red">
        Poisonous to pets
      </Badge>,
    )
  }
  if (human === null || pets === null) {
    badges.push(
      <Badge key="unknown" tone="amber">
        Toxicity unknown
      </Badge>,
    )
  }
  if (human === false && pets === false) {
    badges.push(
      <Badge key="safe" tone="green">
        Not poisonous to humans or pets
      </Badge>,
    )
  }
  return <div className="flex flex-wrap gap-1.5">{badges}</div>
}

export function DetailRow({
  label,
  value,
}: {
  label: string
  value: ReactNode
}) {
  if (value === null || value === undefined || value === '') return null
  return (
    <div className="grid gap-0.5 border-b border-stone-100 py-2 last:border-0 sm:grid-cols-[10rem_1fr] sm:gap-4">
      <dt className="text-xs font-medium tracking-wide text-stone-500 uppercase">
        {label}
      </dt>
      <dd className="text-sm text-stone-800">{value}</dd>
    </div>
  )
}
