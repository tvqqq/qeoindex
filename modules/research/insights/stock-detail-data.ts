import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"
import type { StockDetailData, StockWatchlistItem } from "@/components/stock-detail/types"
import { getCanonicalUniverse, type CanonicalUniverseStock } from "@/modules/market/universe/index"
import { normalizeToKiloPrice } from "@/modules/market/data-contract"
import { getInsightsRatingForTicker } from "@/modules/research/insights/data"

export const VN_TOP_COMPANY_NAMES: Record<string, string> = {
  VIC: "Tập đoàn Vingroup",
  VHM: "Công ty Cổ phần Vinhomes",
  VRE: "Công ty Cổ phần Vincom Retail",
  HPG: "Tập đoàn Hòa Phát",
  VNM: "Công ty Cổ phần Sữa Việt Nam (Vinamilk)",
  FPT: "Công ty Cổ phần FPT",
  MSN: "Tập đoàn Masan",
  MWG: "Công ty Cổ phần Đầu tư Thế Giới Di Động",
  VCB: "Ngân hàng TMCP Ngoại thương Việt Nam (Vietcombank)",
  BID: "Ngân hàng TMCP Đầu tư và Phát triển Việt Nam (BIDV)",
  CTG: "Ngân hàng TMCP Công Thương Việt Nam (VietinBank)",
  TCB: "Ngân hàng TMCP Kỹ Thương Việt Nam (Techcombank)",
  MBB: "Ngân hàng TMCP Quân Đội (MBBank)",
  VPB: "Ngân hàng TMCP Việt Nam Thịnh Vượng (VPBank)",
  ACB: "Ngân hàng TMCP Á Châu (ACB)",
  HDB: "Ngân hàng TMCP Phát triển TP.HCM (HDBank)",
  STB: "Ngân hàng TMCP Sài Gòn Thương Tín (Sacombank)",
  SHB: "Ngân hàng TMCP Sài Gòn - Hà Nội (SHB)",
  VIB: "Ngân hàng TMCP Quốc tế Việt Nam (VIB)",
  TPB: "Ngân hàng TMCP Tiên Phong (TPBank)",
  SSB: "Ngân hàng TMCP Đông Nam Á (SeABank)",
  MSB: "Ngân hàng TMCP Hàng Hải Việt Nam (MSB)",
  LPB: "Ngân hàng TMCP Lộc Phát Việt Nam (LPBank)",
  GAS: "Tổng Công ty Khí Việt Nam (PV GAS)",
  PLX: "Tập đoàn Xăng Dầu Việt Nam (Petrolimex)",
  POW: "Tổng Công ty Điện lực Dầu khí Việt Nam (PV Power)",
  BSR: "Công ty Cổ phần Lọc hóa dầu Bình Sơn",
  PVD: "Tổng Công ty Cổ phần Khoan và Dịch vụ Khoan Dầu khí",
  PVS: "Tổng Công ty Cổ phần Dịch vụ Kỹ thuật Dầu khí Việt Nam",
  SAB: "Tổng Công ty Cổ phần Bia - Rượu - Nước giải khát Sài Gòn (Sabeco)",
  VJC: "Công ty Cổ phần Hàng không Vietjet",
  HVN: "Tổng Công ty Hàng không Việt Nam (Vietnam Airlines)",
  GVR: "Tập đoàn Công nghiệp Cao su Việt Nam",
  BVH: "Tập đoàn Bảo Việt",
  SSI: "Công ty Cổ phần Chứng khoán SSI",
  VND: "Công ty Cổ phần Chứng khoán VNDIRECT",
  VCI: "Công ty Cổ phần Chứng khoán Vietcap",
  HCM: "Công ty Cổ phần Chứng khoán TP.HCM (HSC)",
  DGC: "Công ty Cổ phần Tập đoàn Hóa chất Đức Giang",
  DCM: "Công ty Cổ phần Phân bón Dầu khí Cà Mau",
  DPM: "Tổng Công ty Phân bón và Hóa chất Dầu khí Phú Mỹ",
  KDH: "Công ty Cổ phần Đầu tư và Kinh doanh Nhà Khang Điền",
  NLG: "Công ty Cổ phần Đầu tư Nam Long",
  DIG: "Tổng Công ty Cổ phần Đầu tư Phát triển Xây dựng (DIC Corp)",
  DXG: "Công ty Cổ phần Tập đoàn Đất Xanh",
  PDR: "Công ty Cổ phần Phát triển Bất động sản Phát Đạt",
  KBC: "Tổng Công ty Phát triển Đô thị Kinh Bắc",
  VSC: "Công ty Cổ phần Tập đoàn Container Việt Nam",
  GMD: "Công ty Cổ phần Gemadept",
  HAH: "Công ty Cổ phần Vận tải và Xếp dỡ Hải An",
  REE: "Công ty Cổ phần Cơ Điện Lạnh (REE)",
  PNJ: "Công ty Cổ phần Vàng bạc Đá quý Phú Nhuận",
  FRT: "Công ty Cổ phần Bán lẻ Kỹ thuật số FPT (FPT Retail)",
  DGW: "Công ty Cổ phần Thế Giới Số (Digiworld)",
  BCM: "Tổng Công ty Đầu tư và Phát triển Công nghiệp (Becamex IDC)",
  NVL: "Công ty Cổ phần Tập đoàn Đầu tư Địa ốc No Va (Novaland)",
  GEX: "Công ty Cổ phần Tập đoàn GELEX",
  HSG: "Công ty Cổ phần Tập đoàn Hoa Sen",
  NKG: "Công ty Cổ phần Thép Nam Kim",
  VGC: "Tổng Công ty Viglacera",
  PC1: "Công ty Cổ phần Tập đoàn PC1",
  CTR: "Tổng Công ty Cổ phần Công trình Viettel (Viettel Construction)",
  VTP: "Tổng Công ty Cổ phần Bưu chính Viettel (Viettel Post)",
}

type StockWatchlistRatingRow = {
  ticker: string
  company_name: string | null
  price: number | null
  price_change_pct: number | null
}

function nullableNumber(value: unknown) {
  if (value == null || value === "") return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function resolveCleanCompanyName(
  ticker: string,
  candidates: (string | null | undefined)[],
  sector?: string | null,
): string {
  const normTicker = ticker.trim().toUpperCase()
  for (const candidate of candidates) {
    if (!candidate) continue
    const trimmed = candidate.trim()
    if (trimmed.toUpperCase() === normTicker) continue
    if (trimmed.toUpperCase().startsWith(`${normTicker} ·`)) continue
    if (trimmed.toUpperCase().startsWith(`${normTicker} -`)) continue
    if (sector && trimmed.toLowerCase() === sector.trim().toLowerCase()) continue
    if (trimmed.length > 2) return trimmed
  }
  if (VN_TOP_COMPANY_NAMES[normTicker]) {
    return VN_TOP_COMPANY_NAMES[normTicker]
  }
  return `Công ty Cổ phần ${normTicker}`
}

async function getStockDetailWatchlistSnapshot(
  supabase: SupabaseClient,
  stocks: readonly CanonicalUniverseStock[],
): Promise<StockWatchlistItem[]> {
  const tickers = stocks.map((item) => item.ticker)
  if (!tickers.length) return []

  const latest = await supabase
    .from("insights_stock_ratings")
    .select("as_of_date")
    .eq("is_published", true)
    .eq("source", "kfsp")
    .in("ticker", tickers)
    .order("as_of_date", { ascending: false })
    .limit(1)
    .maybeSingle()

  const byTicker = new Map<string, StockWatchlistRatingRow>()
  if (!latest.error && latest.data?.as_of_date) {
    const chunks = Array.from({ length: Math.ceil(tickers.length / 100) }, (_, index) => tickers.slice(index * 100, index * 100 + 100))
    const responses = await Promise.all(chunks.map((chunk) => supabase
      .from("insights_stock_ratings")
      .select("ticker,company_name,price,price_change_pct")
      .eq("is_published", true)
      .eq("source", "kfsp")
      .eq("as_of_date", String(latest.data!.as_of_date))
      .in("ticker", chunk)))
    for (const response of responses) {
      if (response.error) continue
      for (const row of (response.data || []) as StockWatchlistRatingRow[]) {
        byTicker.set(row.ticker, row)
      }
    }
  }

  return stocks.map((item) => {
    const row = byTicker.get(item.ticker)
    const price = nullableNumber(row?.price) ?? 0
    const changePct = nullableNumber(row?.price_change_pct) ?? 0
    return {
      ticker: item.ticker,
      companyName: resolveCleanCompanyName(item.ticker, [row?.company_name, item.companyName], item.sector),
      sector: item.sector || "Khác",
      marketCapT: item.marketCapBillion / 1000,
      price,
      change: price * changePct / 100,
      changePct,
    }
  })
}

async function getOrderbookSnapshotForTicker(supabase: SupabaseClient, ticker: string) {
  const { data, error } = await supabase
    .from("stock_orderbook_snapshots")
    .select("reference_price,ceiling_price,floor_price,latest_price,total_volume,latest_quote")
    .eq("symbol", ticker)
    .maybeSingle()
  if (error || !data) return null
  return data
}

export async function fetchStockDetailData(
  ticker: string,
  supabase?: SupabaseClient,
): Promise<StockDetailData> {
  let decoded = decodeURIComponent(ticker).trim().toUpperCase()
  if (decoded === "TICKER" || !decoded) {
    decoded = "HPG"
  }

  const universe = await getCanonicalUniverse().catch(() => ({ stocks: [] as CanonicalUniverseStock[] }))
  const universeItem = universe.stocks.find((u) => u.ticker === decoded)

  const [ratingRow, snapshot, watchlistSnapshot] = await Promise.all([
    supabase ? getInsightsRatingForTicker(supabase, decoded).catch(() => null) : Promise.resolve(null),
    supabase ? getOrderbookSnapshotForTicker(supabase, decoded).catch(() => null) : Promise.resolve(null),
    supabase ? getStockDetailWatchlistSnapshot(supabase, universe.stocks).catch(() => []) : Promise.resolve([]),
  ])

  const latestQuote = (snapshot?.latest_quote && typeof snapshot.latest_quote === "object" && !Array.isArray(snapshot.latest_quote))
    ? snapshot.latest_quote as Record<string, unknown>
    : null

  const ratingPrice = nullableNumber(ratingRow?.price)
  const snapshotPriceKilo = normalizeToKiloPrice(nullableNumber(snapshot?.latest_price))
  const snapshotPriceVnd = snapshotPriceKilo != null ? Math.round(snapshotPriceKilo * 1000) : null
  const price = ratingPrice ?? snapshotPriceVnd ?? 0

  const snapshotRefKilo = normalizeToKiloPrice(nullableNumber(snapshot?.reference_price))
  const snapshotRefVnd = snapshotRefKilo != null ? Math.round(snapshotRefKilo * 1000) : null
  const changePct = nullableNumber(ratingRow?.changePercent) ?? (
    snapshotPriceVnd != null && snapshotRefVnd != null && snapshotRefVnd > 0
      ? ((snapshotPriceVnd - snapshotRefVnd) / snapshotRefVnd) * 100
      : 0
  )
  const refPrice = snapshotRefVnd ?? (changePct !== 0 && price > 0 ? Math.round(price / (1 + changePct / 100)) : price)
  const change = price > 0 && refPrice > 0 ? price - refPrice : (price * changePct) / 100

  const highKilo = normalizeToKiloPrice(nullableNumber(latestQuote?.highPrice))
  const lowKilo = normalizeToKiloPrice(nullableNumber(latestQuote?.lowPrice))
  const ceilingKilo = normalizeToKiloPrice(nullableNumber(snapshot?.ceiling_price))
  const floorKilo = normalizeToKiloPrice(nullableNumber(snapshot?.floor_price))

  const highPrice = highKilo != null ? Math.round(highKilo * 1000) : price
  const lowPrice = lowKilo != null ? Math.round(lowKilo * 1000) : price
  const ceilingPrice = ceilingKilo != null ? Math.round(ceilingKilo * 1000) : Math.round(refPrice * 1.07)
  const floorPrice = floorKilo != null ? Math.round(floorKilo * 1000) : Math.round(refPrice * 0.93)
  const volume = nullableNumber(snapshot?.total_volume) ?? nullableNumber(ratingRow?.volume) ?? 0
  const marketCapT = ratingRow?.marketCapBillion != null
    ? ratingRow.marketCapBillion / 1000
    : (universeItem ? universeItem.marketCapBillion / 1000 : 0)

  const pe = nullableNumber(ratingRow?.peTtm)
  const pb = nullableNumber(ratingRow?.pbTtm)
  const roe = nullableNumber(ratingRow?.metricGroups?.fundamentals?.roe_ttm_pct)
  const eps = nullableNumber(ratingRow?.metricGroups?.fundamentals?.eps_ttm_vnd)

  const sector = ratingRow?.sector || universeItem?.sector || "Chưa phân ngành"
  const resolvedCompanyName = resolveCleanCompanyName(
    decoded,
    [ratingRow?.companyName, universeItem?.companyName],
    sector,
  )

  const watchlist = [...watchlistSnapshot]
  if (!watchlist.some((w) => w.ticker === decoded)) {
    watchlist.unshift({
      ticker: decoded,
      companyName: resolvedCompanyName,
      sector,
      marketCapT,
      price,
      change,
      changePct,
    })
  }

  return {
    ticker: decoded,
    companyName: resolvedCompanyName,
    exchange: ratingRow?.exchange || universeItem?.exchange || "HOSE",
    sector,
    rank: universeItem?.rank ?? ratingRow?.top100Rank ?? undefined,
    price,
    change,
    changePct,
    refPrice,
    highPrice,
    lowPrice,
    ceilingPrice,
    floorPrice,
    volume,
    marketCapT,
    pe,
    pb,
    roe,
    eps,
    watchlist,
    ratingRow,
  }
}
