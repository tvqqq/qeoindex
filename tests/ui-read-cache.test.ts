import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

import { clearAllUiCaches, invalidateUiCache, readThroughUiCache } from "../modules/shared/cache/ui-data-cache.ts"
import { isNetlifyHosting } from "../modules/shared/hosting.ts"

function source(path: string) {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8")
}

test("readThroughUiCache caches valid values in memory and respects tag invalidation", async () => {
  clearAllUiCaches()
  let loads = 0
  const opts = {
    namespace: "test-ns",
    key: "k1",
    tag: "test-tag",
    name: "Test value",
    ttlSeconds: 60,
    validate: (value: unknown): value is { count: number } =>
      Boolean(value && typeof value === "object" && typeof (value as { count?: unknown }).count === "number"),
    load: async () => {
      loads += 1
      return { count: loads }
    },
  }

  const first = await readThroughUiCache(opts)
  const second = await readThroughUiCache(opts)
  assert.deepEqual(first, { count: 1 })
  assert.deepEqual(second, { count: 1 })
  assert.equal(loads, 1)

  await invalidateUiCache({ namespace: "test-ns", key: "k1", tag: "test-tag" })
  const third = await readThroughUiCache(opts)
  assert.deepEqual(third, { count: 2 })
  assert.equal(loads, 2)
})

test("readThroughUiCache skips caching when shouldCache returns false", async () => {
  clearAllUiCaches()
  let loads = 0
  const opts = {
    namespace: "test-skip",
    key: "k2",
    tag: "test-skip-tag",
    name: "Skip empty",
    ttlSeconds: 60,
    validate: (value: unknown): value is Record<string, number> =>
      Boolean(value && typeof value === "object"),
    shouldCache: (value: Record<string, number>) => Object.keys(value).length > 0,
    load: async () => {
      loads += 1
      return {}
    },
  }

  await readThroughUiCache(opts)
  await readThroughUiCache(opts)
  assert.equal(loads, 2)
})

test("hosting helper detects Netlify environment", () => {
  assert.equal(isNetlifyHosting({ NETLIFY: "true" }), true)
  assert.equal(isNetlifyHosting({ QEO_HOSTING_PROVIDER: "netlify" }), true)
  assert.equal(isNetlifyHosting({}), false)
})

test("package.json has no Vercel, Upstash, or workflow runtime dependencies", () => {
  const pkg = JSON.parse(source("package.json"))
  const deps = { ...pkg.dependencies, ...pkg.devDependencies }
  for (const banned of [
    "@vercel/analytics",
    "@vercel/connect",
    "@vercel/functions",
    "@vercel/speed-insights",
    "@upstash/redis",
    "workflow",
    "pdfjs-dist",
  ]) {
    assert.equal(deps[banned], undefined, `Unexpected retired dependency: ${banned}`)
  }
  assert.ok(deps["@netlify/plugin-nextjs"], "@netlify/plugin-nextjs must be present")
})
