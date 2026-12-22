import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

import {
  fiveMinuteBucket,
  intradaySnapshot,
  isRecentFiveMinuteSnapshot,
  mergeFiveMinuteClose,
  normalizeEpochSeconds,
  normalizeMarketPrice,
  previousSessionClose,
  selectLatestSession,
} from "../modules/market/realtime/intraday-5m.ts"

test("fiveMinuteBucket divides timestamps into 5-minute buckets", () => {
  const base = Math.floor(Date.UTC(2026, 8, 10, 2, 15, 0) / 1000)
  assert.equal(fiveMinuteBucket(base + 60), fiveMinuteBucket(base))
  assert.equal(fiveMinuteBucket(base + 299), fiveMinuteBucket(base))
  assert.equal(fiveMinuteBucket(base + 300), fiveMinuteBucket(base) + 1)
})

test("mergeFiveMinuteClose updates existing bucket or appends new one", () => {
  const base = 1_700_000_100
  const initial = [{ time: base, close: 25.0 }]
  const updated = mergeFiveMinuteClose(initial, 25.5, base + 60)
  assert.equal(updated.length, 1)
  assert.equal(updated[0].close, 25.5)

  const appended = mergeFiveMinuteClose(initial, 26.0, base + 300)
  assert.equal(appended.length, 2)
  assert.equal(appended[1].close, 26.0)
})

test("normalizeMarketPrice and epoch helpers stay deterministic", () => {
  assert.equal(normalizeMarketPrice(25400, 25.0), 25.4)
  assert.equal(normalizeMarketPrice(25.4, 25.0), 25.4)
  assert.equal(normalizeEpochSeconds(1_700_000_000_000, 0), 1_700_000_000)
  assert.equal(normalizeEpochSeconds(1_700_000_000, 0), 1_700_000_000)
})

test("session snapshot helpers preserve reference and latest session", () => {
  const bars = [
    { date: "2026-09-09", open: 24, close: 24.2 },
    { date: "2026-09-10", open: 24.2, close: 24.8 },
  ]
  const latest = selectLatestSession(bars, "2026-09-10", (bar) => bar.date)
  assert.ok(latest)
  assert.equal(latest.date, "2026-09-10")
  assert.equal(latest.items.length, 1)
  assert.equal(previousSessionClose(bars, "2026-09-10", (bar) => bar.date, (bar) => bar.close), 24.2)
  const snap = intradaySnapshot(latest.items, 24.2)
  assert.equal(snap.price, 24.8)
  assert.equal(snap.reference, 24.2)
  assert.equal(isRecentFiveMinuteSnapshot(new Date("2026-09-10T02:20:00Z").toISOString(), new Date("2026-09-10T02:22:00Z")), true)
})

test("intraday service uses in-memory cache with no Redis or Vercel runtime cache", () => {
  const service = readFileSync(new URL("../modules/market/realtime/intraday-5m-service.ts", import.meta.url), "utf8")
  assert.match(service, /getInMemoryCache/)
  assert.doesNotMatch(service, /@upstash\/redis/)
  assert.doesNotMatch(service, /@vercel\/functions/)
})
