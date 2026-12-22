import { createIoBudget } from "./io-budget.ts"

const MAX_CACHE_ENTRIES = 256

type CacheEntry = {
  value: unknown
  expiresAt: number
  tags: string[]
}

const memoryStores = new Map<string, Map<string, CacheEntry>>()

function getStore(namespace: string) {
  let store = memoryStores.get(namespace)
  if (!store) {
    store = new Map<string, CacheEntry>()
    memoryStores.set(namespace, store)
  }
  return store
}

function getDefaultMemoryCache(namespace: string): UiCacheRuntime {
  const store = getStore(namespace)
  return {
    async get(key: string) {
      const entry = store.get(key)
      if (!entry) return undefined
      if (entry.expiresAt <= Date.now()) {
        store.delete(key)
        return undefined
      }
      return entry.value
    },
    async set(key: string, value: unknown, options: { ttl: number; tags: string[]; name: string }) {
      const ttlMs = Math.max(0, options.ttl * 1000)
      if (ttlMs <= 0) return
      store.delete(key)
      store.set(key, {
        value,
        expiresAt: Date.now() + ttlMs,
        tags: options.tags,
      })
      while (store.size > MAX_CACHE_ENTRIES) {
        const oldestKey = store.keys().next().value
        if (oldestKey === undefined) break
        store.delete(oldestKey)
      }
    },
    async expireTag(tag: string) {
      for (const [key, entry] of store.entries()) {
        if (entry.tags.includes(tag)) store.delete(key)
      }
    },
  }
}

export function getInMemoryCache({ namespace }: { namespace: string }): UiCacheRuntime {
  return getDefaultMemoryCache(namespace)
}

export function clearAllUiCaches(): number {
  let removed = 0
  for (const store of memoryStores.values()) {
    removed += store.size
    store.clear()
  }
  return removed
}

type UiCacheOptions<T> = {
  namespace: string
  key: string
  tag: string
  name: string
  ttlSeconds: number
  validate: (value: unknown) => value is T
  shouldCache?: (value: T) => boolean
  ioBudgetMs?: number
  load: () => Promise<T>
}

type UiCacheInvalidation = Pick<UiCacheOptions<unknown>, "namespace" | "key" | "tag">

type UiCacheRuntime = {
  get: (key: string) => Promise<unknown>
  set: (key: string, value: unknown, options: { ttl: number; tags: string[]; name: string }) => Promise<unknown>
  expireTag?: (tag: string) => Promise<unknown>
}

type UiCacheAdapters = {
  getCache?: (options: { namespace: string }) => UiCacheRuntime
}

/**
 * Short-lived bounded in-memory read-through cache for UI-facing canonical data.
 * No external Redis/Vercel runtime cache is required on Netlify.
 * The canonical Supabase/provider loader remains authoritative and cache failures fail open.
 */
export async function readThroughUiCache<T>({
  namespace,
  key,
  tag,
  name,
  ttlSeconds,
  validate,
  shouldCache = () => true,
  ioBudgetMs,
  load,
}: UiCacheOptions<T>, adapters: UiCacheAdapters = {}): Promise<T> {
  const cache = (adapters.getCache ?? getInMemoryCache)({ namespace })
  const ioBudget = createIoBudget(ioBudgetMs)

  const cacheRead = await ioBudget.run(() => cache.get(key))
  if (cacheRead.status === "completed" && validate(cacheRead.value)) return cacheRead.value

  const fresh = await load()
  if (!shouldCache(fresh)) return fresh

  await ioBudget.run(() =>
    Promise.resolve().then(() => cache.set(key, fresh, { ttl: ttlSeconds, tags: [tag], name })),
  )
  return fresh
}

/** Expires the tag inside the in-memory namespace cache. */
export async function invalidateUiCache({ namespace, tag }: UiCacheInvalidation) {
  const cache = getInMemoryCache({ namespace })
  await Promise.resolve().then(() => cache.expireTag?.(tag))
}
