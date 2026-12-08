import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dataDir = mkdtempSync(join(tmpdir(), 'fleur-enrich-'))
process.env.DATABASE_PATH = join(dataDir, 'fleur.db')
process.env.FLEUR_TODAY = '2026-12-09'
process.env.PERENUAL_API_KEY = 'test-key'
process.env.PERENUAL_BASE_URL = 'https://perenual.com/api'
process.env.PERENUAL_DAILY_LIMIT = '100'

import { enrichPlant } from '#/server/enrichment'
import { closeDb } from '#/server/db'
import { getApiUsage, tryConsumeApiUsage } from '#/server/repo'

const TODAY = '2026-12-09'

afterEach(() => {
  vi.unstubAllGlobals()
})

afterAll(() => {
  closeDb()
  rmSync(dataDir, { recursive: true, force: true })
})

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })
}

const ALA_EMPTY = () => json({ searchResults: { results: [] } })
const GBIF_EMPTY = () => json({ results: [] })

function installFetch(perenual: (url: string) => Response | null): string[] {
  const calls: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      calls.push(url)
      if (url.includes('biocache-ws.ala.org.au/ws/autocomplete')) {
        return ALA_EMPTY()
      }
      if (url.includes('api.gbif.org')) return GBIF_EMPTY()
      if (url.includes('perenual.com')) {
        return perenual(url) ?? new Response('{}', { status: 404 })
      }
      return new Response('{}', { status: 404 })
    }),
  )
  return calls
}

describe('on-demand enrichment', () => {
  it('caches a successful lookup and reuses it without network calls', async () => {
    const calls = installFetch((url) => {
      if (url.includes('/species-list')) {
        return json({ data: [{ id: 1 }] })
      }
      if (url.includes('/species/details/1')) {
        return json({
          id: 1,
          common_name: 'Cache plant',
          scientific_name: 'Cacheus plantus',
          watering_general_benchmark: { value: '3-4', unit: 'days' },
          poisonous_to_humans: 0,
          poisonous_to_pets: 0,
        })
      }
      return null
    })

    const first = await enrichPlant('cache plant')
    expect(first.cached).toBe(false)
    expect(first.sources).toContain('Perenual')
    expect(first.draft.commonName).toBe('Cache plant')
    expect(first.draft.waterEveryDays).toBe(4)
    const afterFirst = calls.length

    const second = await enrichPlant('cache plant')
    expect(second.cached).toBe(true)
    expect(calls.length).toBe(afterFirst)
  })

  it('never downgrades explicit toxicity when catalog and source conflict', async () => {
    installFetch((url) => {
      if (url.includes('/species-list')) {
        return json({
          data: [
            {
              id: 1,
              common_name: 'Lettuce',
              scientific_name: 'Lactuca sativa',
            },
          ],
        })
      }
      if (url.includes('/species/details/1')) {
        return json({
          id: 1,
          common_name: 'Lettuce',
          scientific_name: 'Lactuca sativa',
          poisonous_to_humans: 1,
          poisonous_to_pets: 1,
        })
      }
      return null
    })

    const result = await enrichPlant('lettuce conflict check')
    expect(result.draft.poisonousToHumans).toBe(true)
    expect(result.draft.poisonousToPets).toBe(true)
    expect(result.notices.join(' ')).toMatch(/disagree on toxicity/i)
  })

  it('skips the detail request for an id outside the free range', async () => {
    const calls = installFetch((url) => {
      if (url.includes('/species-list')) {
        return json({ data: [{ id: 4000 }] })
      }
      if (url.includes('/species/details')) {
        return json({ id: 4000 })
      }
      return null
    })

    const result = await enrichPlant('out of range plant')
    expect(calls.some((url) => url.includes('/species/details'))).toBe(false)
    expect(result.notices.join(' ')).toMatch(/outside the free/i)
  })

  it('returns a clear budget state without calling Perenual', async () => {
    const used = getApiUsage('perenual', TODAY)
    process.env.PERENUAL_DAILY_LIMIT = String(used + 1)
    expect(
      tryConsumeApiUsage('perenual', TODAY, used + 1),
    ).toBe('ok')

    const calls = installFetch(() => json({ data: [] }))
    const result = await enrichPlant('budget plant')
    expect(calls.some((url) => url.includes('perenual.com'))).toBe(false)
    expect(result.notices.join(' ')).toMatch(/budget reached/i)
  })

  it('degrades cleanly with no key and an unreachable network', async () => {
    process.env.PERENUAL_API_KEY = ''
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline')
      }),
    )
    const result = await enrichPlant('offline plant')
    expect(result.draft.commonName).toBe('offline plant')
    expect(result.notices.join(' ')).toMatch(/no PERENUAL_API_KEY/i)
    expect(result.notices.join(' ')).toMatch(/No taxonomy match/i)
    process.env.PERENUAL_API_KEY = 'test-key'
  })
})
