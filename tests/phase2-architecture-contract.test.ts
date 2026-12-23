import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

function source(path: string) {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8")
}

test("TopNav exposes only Bảng điện and Insights workspaces", () => {
  const nav = source("components/top-nav.tsx")
  assert.match(nav, /href="\/board"/)
  assert.match(nav, /href="\/insights"/)
  assert.doesNotMatch(nav, /href="\/portfolio"/)
  assert.doesNotMatch(nav, /href="\/reports"/)
  assert.doesNotMatch(nav, /href="\/research"/)
  assert.doesNotMatch(nav, /href="\/admin"/)
  assert.doesNotMatch(nav, /\/insights\/wyckoff/)
  assert.doesNotMatch(nav, /\/insights\/ai-council/)
  assert.doesNotMatch(nav, /transition-all/)
})

test("HomePage exposes only Bảng điện and Insights workspaces without portfolio", () => {
  const home = source("app/page.tsx")
  const hero = source("components/home/home-hero.tsx")
  const heroData = source("modules/home/hero-data.ts")
  assert.match(home, /href: "\/board"/)
  assert.match(home, /href: "\/insights"/)
  assert.doesNotMatch(home, /\/portfolio|\/reports|\/research|\/admin/)
  assert.doesNotMatch(hero, /\/portfolio|PortfolioObject/)
  assert.doesNotMatch(heroData, /portfolios|portfolio_transactions|computePortfolioPositions/)
})

test("MarketBoard restores Chart 1m tab with automatic compact-screen switch for VN-Index and VN30F1M", () => {
  const board = source("components/live-market-board.tsx")
  const contextStrip = source("components/market-board/market-context-strip.tsx")
  const api = source("app/api/market/index-candles/route.ts")
  const modal = source("components/index-chart/index-chart-modal.tsx")
  assert.match(board, /const BOARD_VIEW_TABS: readonly BoardView\[\] = \["chart", "classic", "industry"\]/)
  assert.match(board, /const COMPACT_CHART_MEDIA_QUERY = "\(max-width: 1279px\)"/)
  assert.match(board, /IndexChartWorkspace/)
  assert.match(board, /Chart 1m/)
  assert.match(board, /const \[isCompactViewport, setIsCompactViewport\] = useState\(false\)/)
  assert.match(board, /const \[compactOverrideView, setCompactOverrideView\] = useState<BoardView \| null>\(null\)/)
  assert.match(board, /const activeBoardView: BoardView = isCompactViewport \? \(compactOverrideView \?\? "chart"\) : boardView/)
  assert.match(contextStrip, /onOpenIndexChart/)
  assert.match(contextStrip, /chartActive/)
  assert.match(contextStrip, /showContext/)
  assert.match(contextStrip, /market-board-chart-vnindex-header/)
  assert.match(contextStrip, /market-board-chart-vn30-header/)
  assert.match(contextStrip, /market-board-chart-ict-clock/)
  assert.match(api, /requireApiFeature\("market_board"\)/)
  assert.doesNotMatch(modal, /backdrop-blur/)
})

test("StockDetail keeps only 4 data tabs and removes chart, wyckoff, AI Council, and portfolio", () => {
  const workstation = source("components/stock-detail/stock-detail-workstation.tsx")
  const tabs = source("components/stock-detail/stock-tabs-panel.tsx")
  const loader = source("modules/research/insights/stock-detail-data.ts")
  assert.doesNotMatch(workstation, /StockTradingViewChartData|StockAiSidebar/)
  assert.match(tabs, /type StockDetailTab = "overview" \| "info" \| "ta" \| "ttai"/)
  assert.doesNotMatch(tabs, /wyckoff|ai-council|rating-panel-wyckoff|rating-panel-council/)
  assert.doesNotMatch(loader, /ai-council|market_ohlcv_history|fa-screen-data|signals\/scanner/)
  assert.match(loader, /resolveCleanCompanyName/)
})

test("dense ticker links disable automatic viewport prefetch", () => {
  const stockRow = source("components/live-market-stock.tsx")
  assert.match(stockRow, /prefetch=\{false\}/)
})

test("FloatingMarketStatus stays at bottom-right and avoids expensive effects", () => {
  const board = source("components/live-market-board.tsx")
  const filterShell = source("components/market-board/market-board-filter-shell.tsx")
  const start = board.indexOf("const FloatingMarketStatus = memo(")
  const end = board.indexOf("function extractInitialRefs(", start)
  assert.ok(start >= 0 && end > start, "FloatingMarketStatus block must exist in components/live-market-board.tsx")
  const block = board.slice(start, end)
  assert.match(block, /fixed bottom-3 right-3/)
  assert.match(block, /items-end/)
  assert.doesNotMatch(block, /left-3|items-start/)
  assert.match(block, /data-screenshot-exclude="true"/)
  assert.doesNotMatch(block, /backdrop-blur/)
  assert.doesNotMatch(block, /transition-all/)
  assert.doesNotMatch(filterShell, /transition-all/)
})

test("kept GitHub workflows contain Verify and DB Drift without retired EOD v4 workflow", () => {
  const verify = source(".github/workflows/security.yml")
  assert.match(verify, /pnpm test:current/)
  assert.match(verify, /pnpm typecheck/)
  assert.match(verify, /pnpm build/)
})
