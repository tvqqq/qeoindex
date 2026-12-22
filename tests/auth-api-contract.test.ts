import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

import { isSessionMutationOriginAllowed, validateMutationOrigin } from "../modules/auth/request-security.ts"

function source(path: string) {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8")
}

test("session mutation origin guard allows configured APP_URL and Netlify deploy origins", () => {
  const prevAppUrl = process.env.APP_URL
  const prevUrl = process.env.URL
  const prevPrime = process.env.DEPLOY_PRIME_URL
  const env = process.env as Record<string, string | undefined>
  const prevEnv = env.NODE_ENV
  try {
    env.APP_URL = "https://qeoindex.qeoqeo.com"
    env.URL = "https://qeoindex.netlify.app"
    env.DEPLOY_PRIME_URL = "https://deploy-preview-1--qeoindex.netlify.app"
    env.NODE_ENV = "production"

    assert.equal(
      validateMutationOrigin(new Request("https://internal/api/auth/session", {
        method: "POST",
        headers: { origin: "https://qeoindex.qeoqeo.com" },
      })).ok,
      true,
    )
    assert.equal(
      validateMutationOrigin(new Request("https://internal/api/auth/session", {
        method: "POST",
        headers: { origin: "https://qeoindex.netlify.app" },
      })).ok,
      true,
    )
    assert.equal(
      validateMutationOrigin(new Request("https://internal/api/auth/session", {
        method: "POST",
        headers: { origin: "https://deploy-preview-1--qeoindex.netlify.app" },
      })).ok,
      true,
    )
    assert.equal(
      validateMutationOrigin(new Request("https://internal/api/auth/session", {
        method: "POST",
        headers: { origin: "https://evil.example.com" },
      })).ok,
      false,
    )
    assert.equal(
      isSessionMutationOriginAllowed(new Request("https://internal/api/market/realtime-token", {
        method: "POST",
        headers: { origin: "https://qeoindex.netlify.app" },
      })),
      true,
    )
    assert.equal(
      isSessionMutationOriginAllowed(new Request("https://internal/api/market/realtime-token", {
        method: "POST",
        headers: { origin: "https://evil.example.com" },
      })),
      false,
    )
  } finally {
    if (prevAppUrl === undefined) delete process.env.APP_URL
    else process.env.APP_URL = prevAppUrl
    if (prevUrl === undefined) delete process.env.URL
    else process.env.URL = prevUrl
    if (prevPrime === undefined) delete process.env.DEPLOY_PRIME_URL
    else process.env.DEPLOY_PRIME_URL = prevPrime
    env.NODE_ENV = prevEnv
  }
})

test("watchlist route is a thin adapter over modules/watchlist/server", () => {
  const route = source("app/api/watchlist/route.ts")
  const server = source("modules/watchlist/server.ts")
  assert.match(route, /@\/modules\/watchlist\/server/)
  assert.match(server, /import "server-only"/)
  assert.match(server, /requireApiUser/)
})

test("realtime-token route uses shared origin guard", () => {
  const route = source("app/api/market/realtime-token/route.ts")
  assert.match(route, /isSessionMutationOriginAllowed/)
  assert.match(route, /requireApiFeature\("market_board"\)/)
})
