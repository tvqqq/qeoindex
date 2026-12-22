import { NextResponse } from "next/server"

import { clearServerSessionCache } from "@/app/api/market/session/route"
import { isMachineRequestAuthorized } from "@/modules/auth/machine"
import { clearAllUiCaches } from "@/modules/shared/cache/ui-data-cache"
import { getSupabaseServerClient } from "@/modules/shared/supabase/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  Pragma: "no-cache",
  "X-Content-Type-Options": "nosniff",
}

export async function POST(request: Request) {
  if (!isMachineRequestAuthorized(
    request,
    [process.env.MARKET_CACHE_ADMIN_SECRET, process.env.CRON_SECRET],
    { allowUnconfiguredInDevelopment: true },
  )) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401, headers: NO_STORE_HEADERS })
  }

  const startedAt = performance.now()
  const cleared: string[] = []

  clearServerSessionCache()
  cleared.push("in-memory-session-cache")

  const removedEntries = clearAllUiCaches()
  cleared.push(`in-memory-ui-cache:${removedEntries}-entries`)

  const supabase = getSupabaseServerClient()
  let supabaseStatus = "not_configured"
  let supabaseRowsCount = 0

  if (supabase) {
    try {
      const { data, error, count } = await supabase
        .from("stock_orderbook_snapshots")
        .select("symbol", { count: "exact" })

      if (!error && data) {
        supabaseStatus = "connected"
        supabaseRowsCount = count ?? data.length
      } else if (error) {
        supabaseStatus = "error"
      }
    } catch {
      supabaseStatus = "error"
    }
  }

  return NextResponse.json({
    ok: true,
    message: "Cache invalidated successfully.",
    cleared,
    durationMs: Math.round(performance.now() - startedAt),
    supabase: {
      status: supabaseStatus,
      rowsCount: supabaseRowsCount,
    },
  }, { headers: NO_STORE_HEADERS })
}
