import type { InsightsRatingRow } from "@/modules/research/insights/data"

export interface StockWatchlistItem {
  ticker: string
  companyName: string
  sector?: string
  marketCapT?: number
  price: number
  change: number
  changePct: number
  isBookmarked?: boolean
}

export interface StockDetailData {
  ticker: string
  companyName: string
  exchange: string
  sector: string
  rank?: number
  price: number
  change: number
  changePct: number
  refPrice: number
  highPrice: number
  lowPrice: number
  ceilingPrice: number
  floorPrice: number
  volume: number
  marketCapT: number
  pe: number | null
  pb: number | null
  roe: number | null
  eps: number | null
  watchlist: StockWatchlistItem[]
  ratingRow?: InsightsRatingRow | null
}
