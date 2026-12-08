const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]

export function isoToday(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10)
}

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = parseIsoDate(value)
  return !Number.isNaN(parsed.getTime()) && isoToday(parsed) === value
}

export function parseIsoDate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1))
}

export function addDays(iso: string, days: number): string {
  const date = parseIsoDate(iso)
  date.setUTCDate(date.getUTCDate() + days)
  return isoToday(date)
}

export function daysBetween(fromIso: string, toIso: string): number {
  const from = parseIsoDate(fromIso).getTime()
  const to = parseIsoDate(toIso).getTime()
  return Math.round((to - from) / 86_400_000)
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parseIsoDate(iso))
}

export function monthName(month: number): string {
  return MONTHS_SHORT[month - 1] ?? ''
}

export function isMonth(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 12
}

export function dayDiffFromToday(iso: string, todayIso: string): number {
  return daysBetween(todayIso, iso)
}
