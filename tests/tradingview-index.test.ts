import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

import { parseTradingViewIndexes } from "../modules/market/providers/tradingview/index.ts"
import { raceHistoryTransports } from "../modules/market/providers/dnse/history-race.ts"

test("parseTradingViewIndexes extracts valid index quotes", () => {
  const parsed = parseTradingViewIndexes({
    data: [
      { s: "HOSE:VNINDEX", d: [1300.5, 0.95, 12.3, 500_000_000] },
      { s: "HOSE:VN30", d: [1350.2, -0.3, -4.1, 200_000_000] },
    ],
  })
  assert.ok(parsed.VNINDEX)
  assert.equal(parsed.VNINDEX?.value, 1300.5)
  assert.equal(parsed.VNINDEX?.changePercent, 0.95)
  assert.ok(parsed.VN30)
  assert.equal(parsed.VN30?.value, 1350.2)
})

test("raceHistoryTransports returns first resolved result", async () => {
  const result = await raceHistoryTransports(
    async () => ({ bars: [1, 2], transport: "primary" }),
    async () => ({ bars: [3, 4], transport: "hedge" }),
    50,
  )
  assert.equal(result.transport, "primary")
})

test("insights page does not import retired scanner or research modules", () => {
  const code = readFileSync(new URL("../modules/research/insights/data.ts", import.meta.url), "utf8")
  assert.doesNotMatch(code, /@\/modules\/signals/)
  assert.doesNotMatch(code, /@\/modules\/research\/data/)
  assert.doesNotMatch(code, /@\/modules\/research\/fa-screen-data/)
})
