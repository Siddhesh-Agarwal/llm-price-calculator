import { createFileRoute } from '@tanstack/react-router'
import snapshotData from '@/data/models.snapshot.json'
import { isHealthy, mergeSnapshot, normalizeModels, parseUpstream } from '@/lib/prices'
import type { ProviderDetails } from '@/types/util'

const UPSTREAM_URL = 'https://openrouter.ai/api/v1/models'
const CACHE_KEY = 'https://llm-price.internal/v1/models'
const CACHE_TTL_SECONDS = 3600
const FETCH_TIMEOUT_MS = 8000

type Payload = { fetchedAt: string; models: ProviderDetails[] }

const storedSnapshot = snapshotData as Payload

const JSON_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'public, max-age=300',
}

function respond(
  models: ProviderDetails[],
  source: 'upstream' | 'snapshot',
  fetchedAt: string,
  partial: string[] = [],
) {
  const headers: Record<string, string> = {
    ...JSON_HEADERS,
    'X-Price-Source': source,
    'X-Prices-Fetched-At': fetchedAt,
  }
  if (partial.length > 0) headers['X-Price-Partial'] = partial.join(',')

  return new Response(JSON.stringify(models), { status: 200, headers })
}

function cacheStorage(): Cache | undefined {
  try {
    return typeof caches === 'undefined' ? undefined : caches.default
  } catch {
    return undefined
  }
}

async function readCache(): Promise<Payload | undefined> {
  try {
    const cache = cacheStorage()
    if (!cache) return undefined

    const hit = await cache.match(CACHE_KEY)
    if (!hit) return undefined

    return (await hit.json()) as Payload
  } catch {
    return undefined
  }
}

async function writeCache(payload: Payload): Promise<void> {
  try {
    const cache = cacheStorage()
    if (!cache) return

    await cache.put(
      new Request(CACHE_KEY),
      new Response(JSON.stringify(payload), {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': `public, max-age=${CACHE_TTL_SECONDS}`,
        },
      }),
    )
  } catch {
    // The cache is an optimisation; upstream data is still served without it.
  }
}

async function fetchUpstream(): Promise<ProviderDetails[]> {
  const response = await fetch(UPSTREAM_URL, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { accept: 'application/json' },
  })
  if (!response.ok) throw new Error(`upstream responded ${response.status}`)

  const raw: unknown = await response.json()
  return normalizeModels(parseUpstream(raw))
}

export const Route = createFileRoute('/api')({
  // Production builds drop server-only routes from the start manifest unless
  // the route declares something renderable, so this no-op component keeps
  // `/api` registered. The handlers below still answer every request.
  component: () => null,
  server: {
    handlers: {
      GET: async () => {
        const cached = await readCache()
        if (cached) {
          return respond(cached.models, 'upstream', cached.fetchedAt)
        }

        try {
          const live = await fetchUpstream()
          if (!isHealthy(live)) throw new Error('upstream payload too small')

          const { models, partial } = mergeSnapshot(live, storedSnapshot.models)
          const fetchedAt = new Date().toISOString()
          await writeCache({ fetchedAt, models })

          return respond(models, 'upstream', fetchedAt, partial)
        } catch {
          return respond(
            storedSnapshot.models,
            'snapshot',
            storedSnapshot.fetchedAt,
          )
        }
      },
    },
  },
})
