import { describe, expect, it } from 'vitest'
import {
  addDays,
  daysBetween,
  formatDate,
  isIsoDate,
  isMonth,
  monthName,
} from '#/lib/date'

describe('ISO dates', () => {
  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01')
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29')
    expect(addDays('2026-12-09', -9)).toBe('2026-11-30')
  })

  it('counts whole days between dates', () => {
    expect(daysBetween('2026-12-01', '2026-12-09')).toBe(8)
    expect(daysBetween('2026-12-09', '2026-12-01')).toBe(-8)
  })

  it('rejects impossible dates instead of silently rolling over', () => {
    expect(isIsoDate('2024-02-29')).toBe(true)
    expect(isIsoDate('2026-02-29')).toBe(false)
    expect(isIsoDate('2026-02-30')).toBe(false)
    expect(isIsoDate('2026-1-1')).toBe(false)
    expect(isIsoDate('not-a-date')).toBe(false)
  })

  it('formats with en-GB and UTC', () => {
    expect(formatDate('2026-12-09')).toBe('9 Dec 2026')
  })

  it('names months and validates month numbers', () => {
    expect(monthName(1)).toBe('Jan')
    expect(monthName(12)).toBe('Dec')
    expect(monthName(13)).toBe('')
    expect(isMonth(1)).toBe(true)
    expect(isMonth(12)).toBe(true)
    expect(isMonth(0)).toBe(false)
    expect(isMonth(4.5)).toBe(false)
  })
})
