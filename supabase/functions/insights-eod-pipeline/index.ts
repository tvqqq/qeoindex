import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { isVietnamSecuritiesTradingDay, vietnamDateKey } from "../_shared/vn-market-calendar.ts"

type JsonObject = Record<string, unknown>

interface StepResult {
  ok: boolean
  status: number
  duration_ms: number
  summary?: JsonObject
  error?: string
}

const RATING_TIMEOUT_MS = 45_000
const MARKET_INSIGHT_TIMEOUT_MS = 45_000
const TTAI_TIMEOUT_MS = 55_000

function jsonResponse(body: JsonObject, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } })
}

function asObject(value: unknown): JsonObject | null {
  return value != null && typeof value === "object" && !Array.isArray(value)
    ? value as JsonObject
    : null
}

function constantTimeEqual(left: string, right: string) {
  const encoder = new TextEncoder()
  const a = encoder.encode(left)
  const b = encoder.encode(right)
  let mismatch = a.length ^ b.length
  const length = Math.max(a.length, b.length)
  for (let index = 0; index < length; index += 1) mismatch |= (a[index] ?? 0) ^ (b[index] ?? 0)
  return mismatch === 0
}

const SAFE_SUMMARY_KEYS = [
  "ok",
  "status",
  "error",
  "reason",
  "session_date",
  "as_of_date",
  "latest_rating_date",
  "sync_run_id",
  "processed",
  "failed",
  "skipped",
  "published_row_count",
  "candidate_count",
  "counts",
] as const

function sanitizeSummary(payload: unknown): JsonObject | undefined {
  const obj = asObject(payload)
  if (!obj) return undefined
  const out: JsonObject = {}
  for (const key of SAFE_SUMMARY_KEYS) {
    if (key in obj) {
      const value = obj[key]
      if (value == null || ["string", "number", "boolean"].includes(typeof value)) {
        out[key] = typeof value === "string" ? value.slice(0, 120) : value
      } else if (key === "counts" && asObject(value)) {
        out[key] = value
      }
    }
  }
  return Object.keys(out).length > 0 ? out : undefined
}

async function invokeStep(
  baseUrl: string,
  syncSecret: string,
  slug: string,
  body: JsonObject,
  timeoutMs: number,
): Promise<StepResult> {
  const startedAt = Date.now()
  try {
    const res = await fetch(`${baseUrl}/functions/v1/${slug}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-KFSP-Sync-Secret": syncSecret,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    })
    const payload = await res.json().catch(() => null)
    const summary = sanitizeSummary(payload)
    const result: StepResult = {
      ok: res.ok,
      status: res.status,
      duration_ms: Date.now() - startedAt,
      ...(summary ? { summary } : {}),
    }
    if (!res.ok && typeof summary?.error === "string") {
      result.error = summary.error
    }
    return result
  } catch (err) {
    return {
      ok: false,
      status: 0,
      duration_ms: Date.now() - startedAt,
      error: err instanceof Error ? err.message.slice(0, 120) : "FETCH_FAILED",
    }
  }
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return jsonResponse({ ok: false, error: "METHOD_NOT_ALLOWED" }, 405)

  const expectedSecret = Deno.env.get("KFSP_SYNC_SECRET") || ""
  const providedSecret = req.headers.get("x-kfsp-sync-secret") || ""
  if (!expectedSecret) return jsonResponse({ ok: false, error: "SYNC_SECRET_NOT_CONFIGURED" }, 503)
  if (!constantTimeEqual(expectedSecret, providedSecret)) {
    return jsonResponse({ ok: false, error: "UNAUTHORIZED" }, 401)
  }

  const baseUrl = (Deno.env.get("SUPABASE_URL") || "").replace(/\/$/, "")
  if (!baseUrl) return jsonResponse({ ok: false, error: "SUPABASE_NOT_CONFIGURED" }, 500)

  const startedAt = Date.now()
  const now = new Date()
  const today = vietnamDateKey(now)
  const requestBody = asObject(await req.json().catch(() => null))
  const force = requestBody?.force === true
  const source = typeof requestBody?.source === "string" && requestBody.source.trim()
    ? requestBody.source.trim().slice(0, 64)
    : "supabase_pg_cron"

  if (!force && !isVietnamSecuritiesTradingDay(now)) {
    return jsonResponse({
      ok: true,
      skipped: true,
      reason: "NON_TRADING_DAY",
      session_date: today,
      duration_ms: Date.now() - startedAt,
    })
  }

  // Step 1 (sequential): refresh KFSP stock ratings & universe candidate snapshots first.
  const rating = await invokeStep(
    baseUrl,
    expectedSecret,
    "kfsp-rating-sync",
    { source },
    RATING_TIMEOUT_MS,
  )

  // Step 2 (parallel): both market-insight-eod-sync and kfsp-ttai-history-sync read Step 1's output
  // and write to independent tables.
  const [marketInsight, ttai] = await Promise.all([
    invokeStep(
      baseUrl,
      expectedSecret,
      "market-insight-eod-sync",
      { trigger: source },
      MARKET_INSIGHT_TIMEOUT_MS,
    ),
    invokeStep(
      baseUrl,
      expectedSecret,
      "kfsp-ttai-history-sync",
      { source },
      TTAI_TIMEOUT_MS,
    ),
  ])

  const okCount = [rating.ok, marketInsight.ok, ttai.ok].filter(Boolean).length
  const status = okCount === 3 ? 200 : okCount > 0 ? 207 : 502

  return jsonResponse(
    {
      ok: okCount === 3,
      skipped: false,
      session_date: today,
      duration_ms: Date.now() - startedAt,
      steps: {
        rating,
        market_insight: marketInsight,
        ttai,
      },
    },
    status,
  )
})
