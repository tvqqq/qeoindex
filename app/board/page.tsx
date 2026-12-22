import { LandingLogin } from "@/components/auth/landing-login"
import { MarketBoardFilterShell, type FilterBoardUniverseStock } from "@/components/market-board/market-board-filter-shell"
import type { IndexQuote } from "@/components/live-market-board"
import { MarketUniverseVersionRefresh } from "@/components/market-universe-version-refresh"
import { OrderBookProvider } from "@/components/orderbook/orderbook-context"
import { OrderBookManager } from "@/components/orderbook/orderbook-manager"
import MarketBoardTransition from "@/components/smoothui/market-board-transition"
import { TopNav } from "@/components/top-nav"
import { getServerAuthContext } from "@/modules/auth/server"
import { boardSectorGroupForSector, sectorForTicker } from "@/modules/market/sectors"
import { getCanonicalUniverse, type CanonicalUniverseSnapshot } from "@/modules/market/universe/index"
import { getCanonicalBoardOverviewSnapshots } from "@/modules/shared/supabase/board-overview"
import { isTradingSessionOpen, getMarketSessionStatus } from "@/modules/market/realtime/session-countdown"
import { fetchLiveBatchQuotes } from "@/modules/market/realtime/broker-live-quotes"
import { readThroughUiCache } from "@/modules/shared/cache/ui-data-cache"
import { getCachedIntraday5mSnapshot } from "@/modules/market/realtime/intraday-5m-service"
import { miniChartPointsForDisplay } from "@/modules/market/realtime/session-ui"
import type { LiveStockQuote } from "@/components/live-market-stock"
import type { IntradayPoint } from "@/modules/market/realtime/intraday-5m"
import { getEodForeignRoom } from "@/modules/market/board/shares"
import { getVn30Membership } from "@/modules/market/board/vn30-membership"
import { getPreviousSessionVolumes } from "@/modules/market/board/previous-session-volume"
import { verifiedBoardSessionVolume } from "@/modules/market/board/industry-priceboard"
import styles from "../market-board-performance.module.css"

export const dynamic = "force-dynamic"

const INITIAL_HISTORY_POINTS = 90
const BOARD_SSR_CACHE_NAMESPACE = "board-ssr-v12"
const BOARD_CACHE_IO_BUDGET_MS = 600
const BOARD_INTRADAY_CACHE_IO_BUDGET_MS = 600
const BOARD_SSR_SLOW_STAGE_MS = 3_000

type BoardSsrStage = "total" | "auth" | "canonical" | "seed" | "membership" | "overview" | "quotes" | "history-cache" | "previous-volume"

async function measureBoardSsrStage<T>(stage: BoardSsrStage, operation: () => Promise<T>): Promise<T> {
  const startedAt = performance.now()
  try {
    return await operation()
  } finally {
    const durationMs = Math.round(performance.now() - startedAt)
    if (durationMs >= BOARD_SSR_SLOW_STAGE_MS) {
      console.warn("[board:ssr] slow stage", { stage, durationMs })
    }
  }
}

type InitialBoardData = {
  universe: FilterBoardUniverseStock[]
  initialQuotes: Record<string, LiveStockQuote | IndexQuote>
  initialHistories: Record<string, IntradayPoint[]>
}

function isInitialBoardData(value: unknown): value is InitialBoardData {
  if (!value || typeof value !== "object") return false
  const d = value as Partial<InitialBoardData>
  return Array.isArray(d.universe) && typeof d.initialQuotes === "object" && typeof d.initialHistories === "object"
}

function vietnamDateKey(now: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now)
}

function isPositiveVolumeMap(value: unknown): value is Record<string, number> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value)
    && Object.values(value).every((volume) => typeof volume === "number" && Number.isSafeInteger(volume) && volume > 0))
}

async function loadInitialBoardDataCanonical(now: Date, canonical: CanonicalUniverseSnapshot): Promise<InitialBoardData> {
  const currentDay = vietnamDateKey(now)
  const tickers = canonical.stocks.map((stock) => stock.ticker)
  const [snapshots, liveQuotes, intraday5m, previousVolumes] = await Promise.all([
    measureBoardSsrStage("overview", () => getCanonicalBoardOverviewSnapshots(tickers)),
    measureBoardSsrStage("quotes", () => fetchLiveBatchQuotes(tickers)),
    measureBoardSsrStage("history-cache", () => getCachedIntraday5mSnapshot(tickers, now, { ioBudgetMs: BOARD_INTRADAY_CACHE_IO_BUDGET_MS })),
    measureBoardSsrStage("previous-volume", () => readThroughUiCache({
      namespace: "board-previous-volume-v1",
      key: `${canonical.runId}:${currentDay}`,
      tag: "board-previous-volume",
      name: "Previous completed trading-session volume",
      ttlSeconds: 1800,
      ioBudgetMs: BOARD_CACHE_IO_BUDGET_MS,
      validate: isPositiveVolumeMap,
      shouldCache: (volumes) => Object.keys(volumes).length > 0,
      load: () => getPreviousSessionVolumes(tickers, currentDay),
    })),
  ])

  const cachedRowsBySymbol = intraday5m?.rows
    ? Object.fromEntries(intraday5m.rows.map((row) => [row.symbol, row]))
    : null

  const universe: FilterBoardUniverseStock[] = canonical.stocks.map((stock) => {
    const snap = snapshots[stock.ticker]
    const live = liveQuotes[stock.ticker]
    const cachedRow = cachedRowsBySymbol?.[stock.ticker]
    const lastClosePrice = live?.price || snap?.latest_price || cachedRow?.price || snap?.reference_price || null
    return {
      ticker: stock.ticker,
      rank: stock.rank,
      sector: boardSectorGroupForSector(stock.sector || sectorForTicker(stock.ticker)).sectors[0],
      exchange: stock.exchange || "",
      kfspSector: stock.sector || sectorForTicker(stock.ticker),
      averageVolume50d: stock.averageVolume50d,
      previousSessionVolume: previousVolumes[stock.ticker] ?? null,
      marketCapT: stock.marketCapBillion / 1000,
      lastClose: lastClosePrice,
      lastCloseDate: snap?.session_date || "",
    }
  })

  const initialQuotes: Record<string, LiveStockQuote | IndexQuote> = {}
  const initialHistories: Record<string, IntradayPoint[]> = {}

  for (const stock of universe) {
    const snap = snapshots[stock.ticker]
    const live = liveQuotes[stock.ticker]
    const cachedRow = cachedRowsBySymbol?.[stock.ticker]

    let intraday: IntradayPoint[] = []
    if (cachedRow?.points && cachedRow.points.length > 0) {
      intraday = miniChartPointsForDisplay(cachedRow.points, now).slice(-INITIAL_HISTORY_POINTS)
    } else if (Array.isArray(snap?.intraday_1m) && snap?.session_date === currentDay && snap.intraday_1m.length > 0) {
      intraday = miniChartPointsForDisplay(snap.intraday_1m as unknown as IntradayPoint[], now).slice(-INITIAL_HISTORY_POINTS)
    }

    const lastBarClose = intraday.length > 0 ? (intraday[intraday.length - 1].close ?? (intraday[intraday.length - 1] as any)?.c) : null

    const latestPrice = live?.price || snap?.latest_price || cachedRow?.price || snap?.reference_price || lastBarClose
    // VPS quote has no session/as-of metadata: never use its volume as a verified progress numerator.
    const currentVolume = verifiedBoardSessionVolume({
      volume: snap?.total_volume,
      volumeSessionDay: snap?.session_date,
      volumeAsOf: snap?.updated_at,
      volumeSource: "supabase-snapshot",
    }, currentDay)
    // Reference is exchange metadata (previous-session close), never today's open/current price.
    const ref = live?.reference ?? snap?.reference_price ?? cachedRow?.reference ?? null

    if (latestPrice && latestPrice > 0 && ref && ref > 0) {
      const change = live?.change ?? (latestPrice - ref)
      const changePercent = live?.changePercent ?? ((change / ref) * 100)
      initialQuotes[stock.ticker] = {
        symbol: stock.ticker,
        price: latestPrice,
        reference: ref,
        ceiling: live?.ceiling ?? snap?.ceiling_price ?? undefined,
        floor: live?.floor ?? snap?.floor_price ?? undefined,
        change,
        changePercent,
        volume: currentVolume?.volume ?? live?.volume ?? 0,
        ...(currentVolume ?? {}),
        foreignNetValue: live?.foreignNetValue ?? (snap?.foreign_flow as any)?.foreignNetValue,
        foreignBuyValue: live?.foreignBuyValue ?? (snap?.foreign_flow as any)?.totalBuyValue,
        foreignSellValue: live?.foreignSellValue ?? (snap?.foreign_flow as any)?.totalSellValue,
        foreignBuyVolume: live?.foreignBuyVolume ?? (snap?.foreign_flow as any)?.totalBuyVolume,
        foreignSellVolume: live?.foreignSellVolume ?? (snap?.foreign_flow as any)?.totalSellVolume,
        foreignRoom: live?.foreignRoom ?? (snap?.foreign_flow as any)?.foreignRoom ?? getEodForeignRoom(stock.ticker) ?? null,
        updatedAt: snap?.updated_at || new Date().toISOString(),
      }
      if (intraday.length > 0) initialHistories[stock.ticker] = intraday
    }
  }

  return { universe, initialQuotes, initialHistories }
}

async function loadBoardPage() {
  const auth = await measureBoardSsrStage("auth", getServerAuthContext)
  if (!auth) return <LandingLogin />

  const now = new Date()
  const canonical = await measureBoardSsrStage("canonical", getCanonicalUniverse)
  const isSessionOpen = isTradingSessionOpen(now)
  const session = getMarketSessionStatus(now)
  const ttlSeconds = session.isLiveSession ? 4 : Math.min(session.ttlSeconds, 3600)
  const cacheKey = `ssr:${canonical.runId}:${vietnamDateKey(now)}:${session.cacheBucketKey}`

  const [{ universe, initialQuotes, initialHistories }, vn30Membership] = await Promise.all([
    measureBoardSsrStage("seed", () => readThroughUiCache({
      namespace: BOARD_SSR_CACHE_NAMESPACE,
      key: cacheKey,
      tag: "board-ssr",
      name: "QeoIndex Board SSR Initial Data",
      ttlSeconds,
      validate: isInitialBoardData,
      ioBudgetMs: BOARD_CACHE_IO_BUDGET_MS,
      load: () => loadInitialBoardDataCanonical(now, canonical),
    })),
    measureBoardSsrStage("membership", () => getVn30Membership({ ioBudgetMs: BOARD_CACHE_IO_BUDGET_MS })),
  ])

  return (
    <OrderBookProvider>
      <div data-market-board className={`${styles.performanceSurface} flex h-screen flex-col overflow-hidden bg-background`}>
        <MarketUniverseVersionRefresh universeRunId={canonical.runId} />
        <TopNav />
        <main className="min-h-0 flex-1">
          <MarketBoardTransition className="h-full min-h-0">
            <MarketBoardFilterShell
              universe={universe}
              initialQuotes={initialQuotes}
              initialHistories={initialHistories}
              isSessionOpen={isSessionOpen}
              userId={auth.user.id}
              universeRunId={canonical.runId}
              vn30Membership={vn30Membership}
            />
          </MarketBoardTransition>
        </main>
        <OrderBookManager />
      </div>
    </OrderBookProvider>
  )
}

export default async function BoardPage() {
  return measureBoardSsrStage("total", loadBoardPage)
}
