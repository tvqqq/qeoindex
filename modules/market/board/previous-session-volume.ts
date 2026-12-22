import "server-only"

import { previousTradingSessionDateKey } from "@/modules/market/board/market-context-metrics"
import { getSupabaseServerClient } from "@/modules/shared/supabase/server"

const VOLUME_BASELINE_TIMEOUT_MS = 1_000

/** Exact prior completed trading-session volume from stock_orderbook_snapshots. */
export async function getPreviousSessionVolumes(
  symbols: readonly string[],
  currentDay: string,
): Promise<Record<string, number>> {
  const previousDay = previousTradingSessionDateKey(currentDay)
  const client = getSupabaseServerClient()
  if (!previousDay || !client) return {}

  const tickers = [...new Set(symbols.filter((symbol) => /^[A-Z0-9]{2,12}$/.test(symbol)))].slice(0, 200)
  if (!tickers.length) return {}

  try {
    const { data, error } = await client
      .from("stock_orderbook_snapshots")
      .select("symbol,session_date,total_volume,previous_session_date,previous_session_volume")
      .in("symbol", tickers)
      .limit(200)
      .abortSignal(AbortSignal.timeout(VOLUME_BASELINE_TIMEOUT_MS))

    if (error || !data) return {}
    const result: Record<string, number> = {}
    for (const row of data) {
      const symbol = String(row.symbol || "")
      if (!tickers.includes(symbol)) continue

      const rowPreviousDate = row.previous_session_date ? String(row.previous_session_date) : ""
      const rowPreviousVolume = Number(row.previous_session_volume)
      const rowSessionDate = row.session_date ? String(row.session_date) : ""
      const rowTotalVolume = Number(row.total_volume)

      if (rowPreviousDate === previousDay && row.previous_session_volume != null && Number.isFinite(rowPreviousVolume) && rowPreviousVolume > 0) {
        result[symbol] = rowPreviousVolume
      } else if (rowSessionDate === previousDay && row.total_volume != null && Number.isFinite(rowTotalVolume) && rowTotalVolume > 0) {
        result[symbol] = rowTotalVolume
      }
    }
    return result
  } catch {
    // A delayed/missing snapshot store should not block a realtime board render.
    return {}
  }
}
