import "server-only"

import type { ServerAuthContext } from "@/modules/auth/server"
import {
  getFreshHomepageIndexSnapshot,
  type FreshHomepageIndexSnapshot,
} from "@/modules/home/fresh-market-snapshot"

export type HomeHeroMarket = {
  sessionDate: string | null
  vnindexValue: number | null
  changePct: number | null
  advances: number | null
  declines: number | null
  leadingSector: string | null
  leadingSectorRs: number | null
  sentimentLabel: string | null
  riskLabel: string | null
  snapshotUpdatedAt: string | null
}

export type HomeHeroData = {
  headline: string
  market: HomeHeroMarket
}

const EMPTY_MARKET: HomeHeroMarket = {
  sessionDate: null,
  vnindexValue: null,
  changePct: null,
  advances: null,
  declines: null,
  leadingSector: null,
  leadingSectorRs: null,
  sentimentLabel: null,
  riskLabel: null,
  snapshotUpdatedAt: null,
}

function finiteNumber(value: unknown): number | null {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function nonNegativeInteger(value: unknown): number | null {
  const parsed = finiteNumber(value)
  if (parsed == null || parsed < 0) return null
  return Math.round(parsed)
}

function optionalText(value: unknown): string | null {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  return trimmed ? trimmed.slice(0, 120) : null
}

async function loadMarketSummary(context: ServerAuthContext): Promise<HomeHeroMarket> {
  const { data: daily, error: dailyError } = await context.supabase
    .from("market_insight_daily")
    .select("session_date,sentiment_score,sentiment_label,risk_score,risk_label")
    .order("session_date", { ascending: false })
    .limit(1)
    .maybeSingle()

  if (dailyError || !daily?.session_date) return EMPTY_MARKET

  const sessionDate = String(daily.session_date)
  const [indexResult, sectorResult] = await Promise.all([
    context.supabase
      .from("market_insight_indexes")
      .select("value,change_pct,advances,declines")
      .eq("session_date", sessionDate)
      .eq("index_code", "VNINDEX")
      .maybeSingle(),
    context.supabase
      .from("market_insight_sectors")
      .select("display_name,rs_score")
      .eq("session_date", sessionDate)
      .eq("time_window", "1d")
      .not("rs_score", "is", null)
      .order("rs_score", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])

  const index = indexResult.error ? null : indexResult.data
  const sector = sectorResult.error ? null : sectorResult.data

  return {
    sessionDate,
    vnindexValue: finiteNumber(index?.value),
    changePct: finiteNumber(index?.change_pct),
    advances: nonNegativeInteger(index?.advances),
    declines: nonNegativeInteger(index?.declines),
    leadingSector: optionalText(sector?.display_name),
    leadingSectorRs: finiteNumber(sector?.rs_score),
    sentimentLabel: optionalText(daily.sentiment_label),
    riskLabel: optionalText(daily.risk_label),
    snapshotUpdatedAt: null,
  }
}

function overlayFreshMarket(
  freshIndex: FreshHomepageIndexSnapshot | null,
  persistedMarket: HomeHeroMarket,
): HomeHeroMarket {
  if (!freshIndex) return persistedMarket
  return {
    ...persistedMarket,
    vnindexValue: freshIndex.value,
    changePct: freshIndex.changePct,
    advances: freshIndex.advances ?? persistedMarket.advances,
    declines: freshIndex.declines ?? persistedMarket.declines,
    snapshotUpdatedAt: freshIndex.updatedAt,
  }
}

export function deriveHomeMarketHeadline(market: HomeHeroMarket): string {
  const risk = (market.riskLabel ?? "").toLowerCase()
  const sentiment = (market.sentimentLabel ?? "").toLowerCase()
  const breadthPositive = market.advances != null && market.declines != null && market.advances > market.declines
  const constructiveSentiment = /positive|bull|tích cực|constructive|khả quan|tham lam/.test(sentiment)

  if (/high|cao|elevated|risk[- ]?off|nguy cơ/.test(risk)) {
    return "Rủi ro đang cao\nưu tiên bảo toàn vốn"
  }
  if (breadthPositive && constructiveSentiment) {
    return "Thị trường tích cực\nđộ rộng đang mở rộng"
  }
  if (constructiveSentiment) {
    return "Dòng tiền cải thiện\nưu tiên cổ phiếu dẫn dắt"
  }
  if (/moderate|trung bình|trung tính|caution|thận trọng/.test(risk) || /sợ hãi|fear/.test(sentiment)) {
    return "Thị trường thận trọng\nchờ xác nhận rõ hơn"
  }
  return "Theo dõi thị trường\nra quyết định từ dữ liệu"
}

export async function getHomeHeroData(context: ServerAuthContext): Promise<HomeHeroData> {
  const [persistedMarket, freshIndex] = await Promise.all([
    loadMarketSummary(context).catch(() => EMPTY_MARKET),
    getFreshHomepageIndexSnapshot().catch(() => null),
  ])
  const market = overlayFreshMarket(freshIndex, persistedMarket)

  return {
    market,
    headline: deriveHomeMarketHeadline(market),
  }
}
