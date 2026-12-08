import type {
  CountryCode,
  CountryConfig,
  ZoneBand,
  ZoneFit,
} from './types'

export const COUNTRIES: Record<CountryCode, CountryConfig> = {
  AU: {
    code: 'AU',
    name: 'Australia',
    hemisphere: 'S',
    zoneBands: [
      {
        id: 'frost-free',
        label: 'Frost-free (no regular frost)',
        tempC: 2,
      },
      { id: 'light-frost', label: 'Light frost (−5 to 0°C)', tempC: -2.5 },
      {
        id: 'moderate-frost',
        label: 'Moderate frost (−10 to −5°C)',
        tempC: -7.5,
      },
      {
        id: 'heavy-frost',
        label: 'Heavy frost / snow country (below −10°C)',
        tempC: -12,
      },
    ],
  },
}

export const COUNTRY_CODES = Object.keys(COUNTRIES) as CountryCode[]

export function getCountry(code: CountryCode): CountryConfig {
  return COUNTRIES[code]
}

export function findZoneBand(
  country: CountryCode,
  bandId: string,
): ZoneBand | null {
  return COUNTRIES[country].zoneBands.find((band) => band.id === bandId) ?? null
}

export function zoneFit(
  gardenMinTempC: number,
  plantMinTempC: number | null,
  plantMaxTempC: number | null,
  indoor: boolean | null,
): ZoneFit {
  if (indoor === true) return 'indoor'
  if (plantMinTempC === null) return 'unknown'
  if (gardenMinTempC < plantMinTempC) return 'tough'
  if (plantMaxTempC !== null && gardenMinTempC > plantMaxTempC) return 'tough'
  return 'good'
}

export function formatTempC(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return `${rounded < 0 ? '−' : ''}${Math.abs(rounded)}°C`
}

export type ZoneFitCopy = { label: string; message: string }

export function zoneFitCopy(
  fit: ZoneFit,
  gardenMinTempC: number,
  plantMinTempC: number | null,
  plantMaxTempC: number | null,
): ZoneFitCopy {
  switch (fit) {
    case 'indoor':
      return {
        label: 'Indoor plant',
        message: 'Indoor plant — winter frost is not a factor.',
      }
    case 'unknown':
      return {
        label: 'Unknown fit',
        message: 'Unknown fit — check the plant label for cold tolerance.',
      }
    case 'tough':
      if (plantMinTempC !== null && gardenMinTempC < plantMinTempC) {
        return {
          label: 'Tough in your zone',
          message: `Rated down to ${formatTempC(plantMinTempC)}; your garden sees about ${formatTempC(gardenMinTempC)} in winter — this one may not survive it.`,
        }
      }
      return {
        label: 'Tough in your zone',
        message: `Rated for winters no warmer than ${formatTempC(plantMaxTempC ?? gardenMinTempC)}; your garden is milder than it likes.`,
      }
    case 'good':
      return {
        label: 'Good fit',
        message: 'Should handle your winter temperatures.',
      }
  }
}

// Midpoint of a USDA hardiness zone's minimum-temperature band, in °C.
// Zone 1a ≈ −57.5°F, each half-zone is 5°F (2.8°C) warmer.
export function usdaZoneToTempC(
  zone: string | number | null | undefined,
): number | null {
  if (zone === null || zone === undefined) return null
  const match = String(zone)
    .trim()
    .toLowerCase()
    .match(/^(\d{1,2})([ab])?$/)
  if (!match) return null
  const number = Number(match[1])
  if (number < 1 || number > 13) return null
  const half = match[2] === 'b' ? 5 : 0
  const fahrenheit = -60 + (number - 1) * 10 + half + 2.5
  return Math.round(((fahrenheit - 32) * 5) / 9)
}
