import { describe, expect, it } from 'vitest'
import {
  COUNTRY_CODES,
  findZoneBand,
  formatTempC,
  usdaZoneToTempC,
  zoneFit,
  zoneFitCopy,
} from '#/lib/zones'

describe('zoneFit', () => {
  it('accepts an outdoor plant that handles the garden minimum', () => {
    expect(zoneFit(-7.5, -10, null, false)).toBe('good')
    expect(zoneFit(-7.5, -7.5, null, null)).toBe('good')
  })

  it('flags a plant rated for warmer winters', () => {
    expect(zoneFit(-7.5, -5, null, false)).toBe('tough')
    expect(zoneFit(-2, -10, -5, false)).toBe('tough')
  })

  it('never guesses when tolerance is missing', () => {
    expect(zoneFit(-7.5, null, null, false)).toBe('unknown')
    expect(zoneFit(-7.5, null, null, null)).toBe('unknown')
  })

  it('skips the frost check for indoor plants', () => {
    expect(zoneFit(-7.5, null, null, true)).toBe('indoor')
    expect(zoneFit(-20, 25, null, true)).toBe('indoor')
  })
})

describe('zone copy', () => {
  it('explains a tough fit in plain language', () => {
    const copy = zoneFitCopy('tough', -7.5, -2, null)
    expect(copy.label).toBe('Tough in your zone')
    expect(copy.message).toContain('−2°C')
    expect(copy.message).toContain('−7.5°C')
  })

  it('labels indoor and unknown distinctly', () => {
    expect(zoneFitCopy('indoor', 0, null, null).label).toBe('Indoor plant')
    expect(zoneFitCopy('unknown', 0, null, null).label).toBe('Unknown fit')
  })
})

describe('zone data', () => {
  it('ships Australia as a data-driven band table', () => {
    expect(COUNTRY_CODES).toContain('AU')
    const band = findZoneBand('AU', 'moderate-frost')
    expect(band?.label).toContain('Moderate frost')
    expect(band?.tempC).toBe(-7.5)
  })

  it('normalises USDA zones to a Celsius midpoint', () => {
    expect(usdaZoneToTempC('9a')).toBe(-5)
    expect(usdaZoneToTempC('9b')).toBe(-2)
    expect(usdaZoneToTempC('1a')).toBe(-50)
    expect(usdaZoneToTempC('14a')).toBeNull()
    expect(usdaZoneToTempC('nope')).toBeNull()
  })

  it('formats temperatures with a proper minus sign', () => {
    expect(formatTempC(-2.5)).toBe('−2.5°C')
    expect(formatTempC(5)).toBe('5°C')
  })
})
