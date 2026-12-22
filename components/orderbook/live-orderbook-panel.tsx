"use client"

import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  Activity,
  AlertCircle,
  BarChart3,
  Clock,
  ExternalLink,
  Globe,
  GripVertical,
  Handshake,
  Layers,
  ListFilter,
  Maximize2,
  Minimize2,
  PanelBottom,
  Minus,
  PieChart,
  RefreshCw,
  RotateCcw,
  Sparkles,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react"
import { MarketChangePill } from "@/components/market-change-pill"
import { marketToneFromPrice, marketToneHex, marketToneText } from "@/modules/market/tone"
import { normalizeEpochSeconds, normalizeMarketPrice } from "@/modules/market/realtime/intraday-5m"
import { getMarketUiPhase, isCurrentSessionOrderbookSnapshot, MARKET_SESSION_RESET_EVENT, shouldAcceptRealtimeMiniChart, shouldResetForNewTradingDay } from "@/modules/market/realtime/session-ui"
import { vietnamDateKey } from "@/modules/market/calendar"
import { useFlashAnimation, usePriceFlashAnimation } from "@/modules/shared/ui/use-flash-animation"
import { useLargeTradeNotice } from "@/components/orderbook/large-trade-notice"
import { OrderbookTradeAlert } from "@/components/orderbook/orderbook-trade-alert"
import { playWhaleSound, unlockAudioContext } from "@/modules/shared/ui/sound-engine"
import { calculateSessionCountdown } from "@/modules/market/realtime/session-countdown"
import { calculateForeignRoomPercent, getEodForeignRoom } from "@/modules/market/board/shares"
import type { StockInitialMeta } from "@/components/orderbook/orderbook-context"
import { fetchOrderbookFromSupabaseDirect, subscribeToOrderbookRealtime } from "@/modules/shared/supabase/browser-orderbook"
import { subscribeDnseOrderbookFrames } from "@/modules/market/providers/dnse/orderbook-stream"
import { StockLogo } from "@/components/stock-logo"
import { clampOrderbookRectToViewport, getSnappedOrderbookRect, type OrderbookRect } from "@/components/orderbook/orderbook-snap-layout"

export type DepthLevel = { price: number; volume: number }
export type TradeSide = "BUY" | "SELL" | "UNKNOWN"
export type TradeSource = "DNSE_LIVE" | "DNSE_HISTORY" | "SUPABASE_SNAPSHOT"
export type StreamTrade = { id: string; time: string; price: number; volume: number; side: TradeSide; source: TradeSource }
export type StockQuote = {
  symbol: string
  price: number
  reference?: number
  ceiling?: number
  floor?: number
  change?: number
  changePercent: number
  high?: number
  low?: number
  avgPrice?: number
  totalVolume?: number
  volume?: number
  totalValue?: number
  updatedAt: string
}
type AuctionExpected = {
  phase: "ATO" | "ATC"
  price: number
  quantity: number
  updatedAt: string
}
type StreamState = "CONNECTING" | "LIVE" | "ERROR" | "CLOSED"
type ActivityTab = "trades" | "foreign" | "profile" | "putthrough"
const ACTIVITY_TAB_STYLES: Record<ActivityTab, { border: string; selected: string; icon: string }> = {
  trades: { border: "border-emerald-400/60", selected: "bg-emerald-500/20 text-emerald-300", icon: "text-emerald-400/70" },
  foreign: { border: "border-sky-400/60", selected: "bg-sky-500/20 text-sky-300", icon: "text-sky-400/70" },
  profile: { border: "border-violet-400/60", selected: "bg-violet-500/20 text-violet-300", icon: "text-violet-400/70" },
  putthrough: { border: "border-amber-400/60", selected: "bg-amber-500/20 text-amber-300", icon: "text-amber-400/70" },
}
type HistoryState = "LOADING" | "READY" | "PARTIAL" | "ERROR"

type ForeignSnapshot = {
  symbol: string
  totalBuyVolume: number
  totalSellVolume: number
  totalBuyValue: number
  totalSellValue: number
  availableRoom: number | null
  orderLimitQuantity: number | null
  listedShare: number | null
  investorTypeCode?: string
  updatedAt: string
}

type ForeignFlowEvent = { id: string; time: string; side: "BUY" | "SELL"; volume: number; value: number | null }
type ForeignTimelinePoint = { time: string; timestamp: number; buyValue: number; sellValue: number; netValue: number }
type PutThroughDeal = { id: string; time: string; price: number; volume: number; value: number; type?: string; sym?: string }

type CompanyInfo = {
  nameVi: string
  nameEn?: string
  exchange?: string
  sector?: string
}

type SessionHistoryResponse = {
  ok: boolean
  provider?: string
  message?: string
  sessionStart?: number
  generatedAt?: string
  prices?: Array<{ time: number; open?: number; close: number }>
  trades?: Array<{ id: string; time: number; price: number; volume: number; side: string }>
  tradesTruncated?: boolean
  latestQuote?: {
    time: number | null
    bid: unknown[]
    offer: unknown[]
    matchPrice: number | null
    openPrice: number | null
    reference?: number | null
    ceiling?: number | null
    floor?: number | null
    highPrice?: number | null
    lowPrice?: number | null
    avgPrice?: number | null
    totalVolume?: number | null
  } | null
  foreign?: {
    totalBuyVolume?: number
    totalSellVolume?: number
    totalBuyValue?: number
    totalSellValue?: number
    availableRoom?: number | null
    orderLimitQuantity?: number | null
    listedShare?: number | null
    updatedAt?: string
  } | null
  company?: {
    nameVi?: string
    nameEn?: string
    exchange?: string
    sector?: string
  } | null
  putThrough?: PutThroughDeal[]
}

const ORDERBOOK_VOLUME_MULTIPLIER = 10
const LARGE_TRADE_MIN_VOLUME = 10_000
const OPEN_PRICE_KEYS = ["openPrice", "openingPrice", "open", "openValue", "firstPrice"]
const MAX_SESSION_TRADES = 30_000

/** 
 * Quy tắc phân loại lệnh cá mập:
 * - Nếu spread giá là 0.05 (hoặc giá < 50k) → ngưỡng lọc Cá mập ≥50.000 cp.
 * - Nếu spread giá là 0.1 (hoặc giá ≥ 50k) → ngưỡng lọc Cá mập ≥30.000 cp.
 */
function getWhaleThreshold(price?: number | null, spread?: number | null): number {
  if (spread !== null && spread !== undefined && spread > 0) {
    if (spread <= 0.06) return 50_000
    if (spread >= 0.09) return 30_000
  }

  if (!price || price <= 0) return 50_000
  const normalizedPrice = price > 1000 ? price / 1000 : price
  if (normalizedPrice >= 50) return 30_000
  return 50_000
}

function getWhaleLabel(price?: number | null, spread?: number | null): string {
  const threshold = getWhaleThreshold(price, spread)
  return threshold >= 50_000 ? "≥50K" : "≥30K"
}

export function isAtoTradeTime(timeStr?: string): boolean {
  if (!timeStr) return false
  return timeStr.startsWith("09:15:00") || timeStr.startsWith("09:15:01") || timeStr === "09:15:00" || timeStr === "09:15"
}

export function isAtcTradeTime(timeStr?: string): boolean {
  if (!timeStr) return false
  return timeStr.startsWith("14:45:00") || timeStr.startsWith("14:45:01") || timeStr === "14:45:00" || timeStr === "14:45"
}

const DEFAULT_WIDTH = 780
const MIN_WIDTH = 700
const MIN_HEIGHT = 600
const DEFAULT_HEIGHT = 740

function number(value: unknown) {
  const result = typeof value === "number" ? value : Number(value)
  return Number.isFinite(result) ? result : 0
}

function nullableNumber(value: unknown) {
  if (value === null || value === undefined || value === "") return null
  const result = typeof value === "number" ? value : Number(value)
  return Number.isFinite(result) ? result : null
}

function firstPositive(data: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = number(data[key])
    if (value > 0) return value
  }
  return 0
}

function formatPrice(value?: number | null, allowNegative = false) {
  if (typeof value !== "number" || !Number.isFinite(value) || (!allowNegative && value <= 0)) return "—"
  const normalized = value >= 1000 ? value / 1000 : value
  return new Intl.NumberFormat("vi-VN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(normalized)
}

function formatVolume(value?: number | null) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—"
  return new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(value)
}

function formatMarketValue(value?: number | null) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—"
  const abs = Math.abs(value)
  if (abs >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(abs >= 10_000_000_000 ? 1 : 2)} tỷ`
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1)} tr`
  return new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(value)
}

function formatCompactVolume(value?: number | null) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return "—"
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)} tỷ`
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)} tr`
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)} k`
  return value.toLocaleString("vi-VN")
}

function normalizeDepth(rows: unknown): DepthLevel[] {
  if (!Array.isArray(rows)) return []
  return rows
    .map((row: any) => {
      const rawPrice = number(row?.price)
      const price = rawPrice > 1000 ? rawPrice / 1000 : rawPrice
      const rawVol = number(row?.qtty ?? row?.quantity ?? row?.volume ?? row?.vol)
      const volume = rawVol * ORDERBOOK_VOLUME_MULTIPLIER
      return { price, volume }
    })
    .filter((row) => row.price > 0 && row.volume >= 0)
}

function normalizeTime(value: unknown): string {
  if (value == null || value === "") return "09:15:00"
  const str = String(value).trim()
  if (/^\d{2}:\d{2}:\d{2}$/.test(str)) return str
  if (/^\d{2}:\d{2}$/.test(str)) return `${str}:00`

  if (typeof value === "number") {
    if (value >= 0 && value < 86400) {
      const hrs = Math.floor(value / 3600) % 24
      const mins = Math.floor((value % 3600) / 60)
      const secs = Math.floor(value % 60)
      return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
    }
    const millis = value > 10_000_000_000 ? value : value * 1000
    return new Date(millis).toLocaleTimeString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    })
  }

  if (value && typeof value === "object") {
    const seconds = number((value as any).Seconds ?? (value as any).seconds)
    const nanos = number((value as any).Nanos ?? (value as any).nanos)
    if (seconds > 0) {
      return new Date((seconds + nanos / 1e9) * 1000).toLocaleTimeString("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      })
    }
  }

  const num = Number(str)
  if (Number.isFinite(num) && num >= 0 && num < 86400) {
    const hrs = Math.floor(num / 3600) % 24
    const mins = Math.floor((num % 3600) / 60)
    const secs = Math.floor(num % 60)
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
  }

  const parsed = Date.parse(str)
  if (Number.isFinite(parsed)) {
    return new Date(parsed).toLocaleTimeString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    })
  }

  return "09:15:00"
}

function timeLabel(value: string | number) {
  if (value == null || value === "") return "—"
  const str = String(value).trim()
  if (/^\d{2}:\d{2}:\d{2}$/.test(str)) return str
  if (/^\d{2}:\d{2}$/.test(str)) return `${str}:00`

  const num = Number(str)
  if (Number.isFinite(num) && num >= 0 && num < 86400) {
    const hrs = Math.floor(num / 3600) % 24
    const mins = Math.floor((num % 3600) / 60)
    const secs = Math.floor(num % 60)
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
  }

  if (Number.isFinite(num) && num >= 86400 && num < 1e11) {
    return new Date(num * 1000).toLocaleTimeString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    })
  }

  if (Number.isFinite(num) && num >= 1e11) {
    return new Date(num).toLocaleTimeString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    })
  }

  const parsed = Date.parse(str)
  if (!Number.isFinite(parsed)) return str || "—"
  return new Date(parsed).toLocaleTimeString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  })
}

export function useSessionCountdown() {
  const [countdown, setCountdown] = useState<{ type: "ATO" | "ATC"; label: string; remainingSec: number } | null>(() => {
    return calculateSessionCountdown()
  })

  useEffect(() => {
    const update = () => {
      setCountdown(calculateSessionCountdown())
    }
    update()
    const timer = setInterval(update, 1000)
    return () => clearInterval(timer)
  }, [])

  return countdown
}

function getPriceColorClass(
  price?: number,
  reference?: number,
  ceiling?: number,
  floor?: number
): string {
  if (!price || !Number.isFinite(price)) return "text-foreground font-bold"

  const normPrice = price >= 1000 ? price / 1000 : price
  const ref = reference ? (reference >= 1000 ? reference / 1000 : reference) : undefined
  const ceil = ceiling ? (ceiling >= 1000 ? ceiling / 1000 : ceiling) : (ref ? Math.round(ref * 1.07 * 100) / 100 : undefined)
  const flr = floor ? (floor >= 1000 ? floor / 1000 : floor) : (ref ? Math.round(ref * 0.93 * 100) / 100 : undefined)

  if (ceil && Math.abs(normPrice - ceil) < 0.05) return "text-ceiling font-bold"
  if (flr && Math.abs(normPrice - flr) < 0.05) return "text-floor font-bold"
  if (ref) {
    if (Math.abs(normPrice - ref) < 0.01) return "text-ref font-bold"
    if (normPrice > ref) return "text-up font-bold"
    if (normPrice < ref) return "text-down font-bold"
  }
  return "text-foreground font-bold"
}

function explicitSide(rawSide: unknown): TradeSide {
  const side = String(rawSide ?? "").toUpperCase()
  if (["BUY", "B", "MUA", "BU", "NB"].includes(side)) return "BUY"
  if (["SELL", "S", "BÁN", "BAN", "SD", "NS"].includes(side)) return "SELL"
  return "UNKNOWN"
}

function inferSide(rawSide: unknown, price: number, bids: DepthLevel[], asks: DepthLevel[]): TradeSide {
  const direct = explicitSide(rawSide)
  if (direct !== "UNKNOWN") return direct
  const bestBid = bids[0]?.price
  const bestAsk = asks[0]?.price
  if (bestAsk && price >= bestAsk) return "BUY"
  if (bestBid && price <= bestBid) return "SELL"
  return "UNKNOWN"
}

function sideMeta(side: TradeSide) {
  if (side === "BUY") return { label: "Mua", className: "text-up bg-up/10 border-up/30" }
  if (side === "SELL") return { label: "Bán", className: "text-down bg-down/10 border-down/30" }
  return { label: "Khớp", className: "text-muted-2 bg-panel-2 border-border" }
}

function sidePillMeta(side: TradeSide) {
  if (side === "BUY") return { label: "M", className: "text-up bg-up/15 border-up/40" }
  if (side === "SELL") return { label: "B", className: "text-down bg-down/15 border-down/40" }
  return { label: "—", className: "text-muted-2 bg-panel-2 border-border/80" }
}

function nextQuote(symbol: string, data: Record<string, unknown>, current: StockQuote | null): StockQuote | null {
  const explicitRef = firstPositive(data, ["referencePrice", "refPrice", "reference", "r", "basicPrice", "priorClosePrice"])
  const explicitCeil = firstPositive(data, ["ceilingPrice", "ceiling", "c"])
  const explicitFloor = firstPositive(data, ["floorPrice", "floor", "f"])

  let rawReference = explicitRef ? (explicitRef > 1000 ? explicitRef / 1000 : explicitRef) : 0

  if (!rawReference || (rawReference === current?.price && current?.reference && current.reference !== rawReference)) {
    rawReference = current?.reference ? (current.reference > 1000 ? current.reference / 1000 : current.reference) : 0
  }
  if (!rawReference && explicitCeil && explicitFloor) {
    const c = explicitCeil > 1000 ? explicitCeil / 1000 : explicitCeil
    const f = explicitFloor > 1000 ? explicitFloor / 1000 : explicitFloor
    rawReference = Math.round(((c + f) / 2) * 100) / 100
  } else if (!rawReference && explicitCeil) {
    const c = explicitCeil > 1000 ? explicitCeil / 1000 : explicitCeil
    rawReference = Math.round((c / 1.07) * 100) / 100
  }

  const explicitPrice = firstPositive(data, ["matchPrice", "price", "lastPrice", "matchedPrice", "expectedMatchedPrice", "expectedPrice"])
  const rawPrice = explicitPrice
    ? (explicitPrice > 1000 ? explicitPrice / 1000 : explicitPrice)
    : (current?.price ? (current.price > 1000 ? current.price / 1000 : current.price) : rawReference || 0)
  if (rawPrice <= 0 && rawReference <= 0) return current

  const reference = rawReference > 0 ? (rawReference > 1000 ? rawReference / 1000 : rawReference) : current?.reference
  const price = rawPrice > 0 ? (rawPrice > 1000 ? rawPrice / 1000 : rawPrice) : (reference ?? current?.price ?? 0)
  if (price <= 0) return current

  const ceiling = explicitCeil
    ? (explicitCeil > 1000 ? explicitCeil / 1000 : explicitCeil)
    : current?.ceiling ? (current.ceiling > 1000 ? current.ceiling / 1000 : current.ceiling) : (reference ? Math.round(reference * 1.07 * 100) / 100 : undefined)

  const floor = explicitFloor
    ? (explicitFloor > 1000 ? explicitFloor / 1000 : explicitFloor)
    : current?.floor ? (current.floor > 1000 ? current.floor / 1000 : current.floor) : (reference ? Math.round(reference * 0.93 * 100) / 100 : undefined)

  const rawHigh = firstPositive(data, ["highPrice", "high", "highest"]) || (current?.high ? Math.max(current.high, price) : price)
  const high = rawHigh ? (rawHigh > 1000 ? rawHigh / 1000 : rawHigh) : price

  const rawLow = firstPositive(data, ["lowPrice", "low", "lowest"]) || (current?.low ? Math.min(current.low, price) : price)
  const low = rawLow ? (rawLow > 1000 ? rawLow / 1000 : rawLow) : price

  const rawAvg = firstPositive(data, ["avgPrice", "averagePrice", "avePrice"]) || current?.avgPrice
  const avgPrice = rawAvg ? (rawAvg > 1000 ? rawAvg / 1000 : rawAvg) : undefined
  
  const rawLot = Number(data?.lot)
  const lotVolume = Number.isFinite(rawLot) && rawLot > 0 ? rawLot * 10 : 0
  const totalVolume = firstPositive(data, ["totalVolumeTraded", "totalVolume", "nmTotalTradedQty", "expectedMatchedVolume", "volume"]) || lotVolume || current?.totalVolume
  const change = reference && reference > 0 ? price - reference : (current?.change ?? 0)
  const changePercent = reference && reference > 0 ? ((price - reference) / reference) * 100 : (current?.changePercent ?? 0)

  return {
    symbol,
    price,
    reference: reference || undefined,
    ceiling: ceiling || undefined,
    floor: floor || undefined,
    high: high || undefined,
    low: low || undefined,
    avgPrice: avgPrice || undefined,
    totalVolume: totalVolume || undefined,
    change,
    changePercent,
    updatedAt: new Date().toISOString(),
  }
}

import { clusterTrades, parseTradeSeconds, type ClusteredTrade } from "@/modules/market/realtime/trade-clustering"

export type { ClusteredTrade }

export interface CachedSessionData {
  prices: number[]
  company: CompanyInfo | null
  foreign: ForeignSnapshot | null
  foreignTimeline: ForeignTimelinePoint[]
  quote: StockQuote | null
  bids: DepthLevel[]
  asks: DepthLevel[]
  trades: StreamTrade[]
  putThrough: PutThroughDeal[]
  cachedAt: number
}

export const sessionOrderBookCache = new Map<string, CachedSessionData>()

function currentSessionOrderbookCache(symbol: string): CachedSessionData | null {
  const cached = sessionOrderBookCache.get(symbol)
  return cached && isCurrentSessionOrderbookSnapshot(new Date(cached.cachedAt).toISOString())
    ? cached
    : null
}

function mergeTrades(incoming: StreamTrade[], current: StreamTrade[]) {
  const deduped = new Map<string, StreamTrade>()
  for (const trade of [...incoming, ...current]) deduped.set(trade.id, trade)
  return [...deduped.values()]
    .sort((a, b) => parseTradeSeconds(b.time) - parseTradeSeconds(a.time))
    .slice(0, MAX_SESSION_TRADES)
}

function useDnseOrderBookStream(symbol: string, reconnectKey: number, initialMeta?: StockInitialMeta) {
  const cachedInitial = getMarketUiPhase() === "ATO" ? undefined : currentSessionOrderbookCache(symbol)
  const [state, setState] = useState<StreamState>("CONNECTING")
  const [recoveryKey, setRecoveryKey] = useState(0)
  const [sessionStreamKey, setSessionStreamKey] = useState(0)
  const [bids, setBids] = useState<DepthLevel[]>(() => cachedInitial?.bids ?? [])
  const [asks, setAsks] = useState<DepthLevel[]>(() => cachedInitial?.asks ?? [])
  const [trades, setTrades] = useState<StreamTrade[]>(() => cachedInitial?.trades ?? [])
  const [auctionExpected, setAuctionExpected] = useState<AuctionExpected | null>(null)
  const [foreign, setForeign] = useState<ForeignSnapshot | null>(() => {
    if (cachedInitial?.foreign) return cachedInitial.foreign
    const eodRoom = initialMeta?.foreignRoom ?? getEodForeignRoom(symbol)
    if (initialMeta?.foreignBuyVolume || initialMeta?.foreignSellVolume || initialMeta?.foreignNetValue || eodRoom != null) {
      const buyVol = initialMeta?.foreignBuyVolume || 0
      const sellVol = initialMeta?.foreignSellVolume || 0
      const buyVal = initialMeta?.foreignBuyValue || (buyVol && initialMeta?.price ? buyVol * (initialMeta.price >= 500 ? initialMeta.price : initialMeta.price * 1000) : 0)
      const sellVal = initialMeta?.foreignSellValue || (sellVol && initialMeta?.price ? sellVol * (initialMeta.price >= 500 ? initialMeta.price : initialMeta.price * 1000) : 0)
      return {
        symbol,
        totalBuyVolume: buyVol,
        totalSellVolume: sellVol,
        totalBuyValue: buyVal,
        totalSellValue: sellVal,
        availableRoom: eodRoom ?? null,
        orderLimitQuantity: null,
        listedShare: null,
        updatedAt: new Date().toISOString(),
      }
    }
    return null
  })
  const [foreignEvents, setForeignEvents] = useState<ForeignFlowEvent[]>([])
  const [foreignTimeline, setForeignTimeline] = useState<ForeignTimelinePoint[]>(() => cachedInitial?.foreignTimeline ?? [])
  const [putThroughDeals, setPutThroughDeals] = useState<PutThroughDeal[]>(() => cachedInitial?.putThrough ?? [])
  const seenPutThroughIdsRef = useRef<Set<string>>(new Set(cachedInitial?.putThrough?.map((d) => d.id) ?? []))
  const [latestPtAlert, setLatestPtAlert] = useState<PutThroughDeal | null>(null)
  const [company, setCompany] = useState<CompanyInfo | null>(() => cachedInitial?.company ?? (initialMeta?.companyName ? { nameVi: initialMeta.companyName, sector: initialMeta.sector } : null))
  const [quote, setQuote] = useState<StockQuote | null>(() => {
    if (cachedInitial?.quote) return cachedInitial.quote
    if (!initialMeta?.price && !initialMeta?.reference) return null
    const reference = initialMeta?.reference ? normalizeMarketPrice(initialMeta.reference) ?? initialMeta.reference : undefined
    const price = initialMeta?.price ? normalizeMarketPrice(initialMeta.price, reference) ?? initialMeta.price : (reference ?? 0)
    const ceiling = initialMeta?.ceiling ? normalizeMarketPrice(initialMeta.ceiling, reference || price) ?? initialMeta.ceiling : undefined
    const floor = initialMeta?.floor ? normalizeMarketPrice(initialMeta.floor, reference || price) ?? initialMeta.floor : undefined
    const change = reference && price ? price - reference : 0
    const changePercent = reference && reference > 0 ? (change / reference) * 100 : (initialMeta?.changePercent ?? 0)
    return {
      symbol,
      price,
      reference,
      ceiling,
      floor,
      change,
      changePercent,
      totalVolume: initialMeta?.volume,
      volume: initialMeta?.volume,
      updatedAt: new Date().toISOString(),
    }
  })
  const [priceHistory, setPriceHistory] = useState<number[]>(() => cachedInitial?.prices ?? (initialMeta?.history ?? []))
  const [historyState, setHistoryState] = useState<HistoryState>(() => cachedInitial ? "READY" : "LOADING")
  const [historyMessage, setHistoryMessage] = useState(() => cachedInitial ? "Đã tải từ bộ nhớ đệm." : "")
  const [updatedAt, setUpdatedAt] = useState("")
  const [error, setError] = useState("")
  const depthRef = useRef<{ bids: DepthLevel[]; asks: DepthLevel[] }>({ bids: cachedInitial?.bids ?? [], asks: cachedInitial?.asks ?? [] })
  const lastForeignEventKey = useRef<string>("")
  const lastMiniChartBucket = useRef<number | null>(null)
  const activeSessionDayRef = useRef(vietnamDateKey())
  const sessionPhaseRef = useRef(getMarketUiPhase())
  const lastSessionResetDayRef = useRef<string | null>(null)

  useEffect(() => {
    setAuctionExpected(null)
  }, [symbol])

  useEffect(() => {
    const resetSession = () => {
      const sessionDay = vietnamDateKey()
      if (lastSessionResetDayRef.current === sessionDay) return
      lastSessionResetDayRef.current = sessionDay
      activeSessionDayRef.current = sessionDay
      sessionPhaseRef.current = getMarketUiPhase()
      sessionOrderBookCache.clear()
      depthRef.current = { bids: [], asks: [] }
      lastMiniChartBucket.current = null
      lastForeignEventKey.current = ""
      seenPutThroughIdsRef.current.clear()
      setBids([])
      setAsks([])
      setTrades([])
      setAuctionExpected(null)
      setPriceHistory([])
      setForeign(null)
      setForeignEvents([])
      setForeignTimeline([])
      setPutThroughDeals([])
      setLatestPtAlert(null)
      setUpdatedAt("")
      setError("")
      setHistoryState("READY")
      setHistoryMessage("Phiên mới 09:00 · đang chờ dữ liệu ATO.")
      // Yesterday's reference/limits are not authoritative for the new session.
      setQuote(null)
      setRecoveryKey((key) => key + 1)
      setSessionStreamKey((key) => key + 1)
    }
    const checkSession = () => {
      const now = new Date()
      const phase = getMarketUiPhase(now)
      const previousPhase = sessionPhaseRef.current
      const newTradingDay = shouldResetForNewTradingDay(activeSessionDayRef.current, now)
      sessionPhaseRef.current = phase
      if (newTradingDay || (phase === "ATO" && previousPhase !== "ATO")) {
        resetSession()
      } else if (previousPhase === "ATO" && phase === "CONTINUOUS") {
        // Backfill the first matched trades when the ATO auction completes.
        setRecoveryKey((key) => key + 1)
      }
    }
    window.addEventListener(MARKET_SESSION_RESET_EVENT, resetSession)
    const mountReset = getMarketUiPhase() === "ATO" ? window.setTimeout(resetSession, 0) : null
    const timer = window.setInterval(checkSession, 15_000)
    const onVisibility = () => { if (document.visibilityState === "visible") checkSession() }
    document.addEventListener("visibilitychange", onVisibility)
    window.addEventListener("focus", checkSession)
    return () => {
      window.removeEventListener(MARKET_SESSION_RESET_EVENT, resetSession)
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", onVisibility)
      window.removeEventListener("focus", checkSession)
      if (mountReset !== null) window.clearTimeout(mountReset)
    }
  }, [symbol, initialMeta])

  useEffect(() => {
    const isAto = getMarketUiPhase() === "ATO"
    const cached = isAto ? null : currentSessionOrderbookCache(symbol)
    if (cached) {
      setBids(cached.bids)
      setAsks(cached.asks)
      setTrades(cached.trades)
      setForeign(cached.foreign)
      setForeignTimeline(cached.foreignTimeline)
      setPutThroughDeals(cached.putThrough)
      if (cached.company) setCompany(cached.company)
      if (cached.quote) setQuote(cached.quote)
      if (cached.prices.length) setPriceHistory(cached.prices)
      setHistoryState("READY")
      setHistoryMessage("Đã tải từ bộ nhớ đệm.")
    } else if (initialMeta) {
      if (initialMeta.price || initialMeta.reference) {
        const rawRef = initialMeta.reference ?? 0
        const reference = rawRef > 1000 ? rawRef / 1000 : rawRef
        const rawPrice = initialMeta.price ?? reference
        const price = rawPrice > 1000 ? rawPrice / 1000 : rawPrice
        const rawCeil = initialMeta.ceiling
        const ceiling = rawCeil ? (rawCeil > 1000 ? rawCeil / 1000 : rawCeil) : (reference ? Math.round(reference * 1.07 * 100) / 100 : undefined)
        const rawFloor = initialMeta.floor
        const floor = rawFloor ? (rawFloor > 1000 ? rawFloor / 1000 : rawFloor) : (reference ? Math.round(reference * 0.93 * 100) / 100 : undefined)
        const change = reference && price ? price - reference : 0
        const changePercent = reference && reference > 0 ? (change / reference) * 100 : (initialMeta.changePercent ?? 0)
        setQuote({
          symbol,
          price,
          reference: reference || undefined,
          ceiling,
          floor,
          change,
          changePercent,
          totalVolume: initialMeta.volume,
          volume: initialMeta.volume,
          updatedAt: new Date().toISOString(),
        })
      }
      const eodRoom = initialMeta.foreignRoom ?? getEodForeignRoom(symbol)
      if (initialMeta.foreignBuyVolume || initialMeta.foreignSellVolume || initialMeta.foreignNetValue || eodRoom != null) {
        const buyVol = initialMeta.foreignBuyVolume || 0
        const sellVol = initialMeta.foreignSellVolume || 0
        const buyVal = initialMeta.foreignBuyValue || (buyVol && initialMeta.price ? buyVol * (initialMeta.price >= 500 ? initialMeta.price : initialMeta.price * 1000) : 0)
        const sellVal = initialMeta.foreignSellValue || (sellVol && initialMeta.price ? sellVol * (initialMeta.price >= 500 ? initialMeta.price : initialMeta.price * 1000) : 0)
        setForeign((curr) => {
          if (curr && (curr.totalBuyVolume > 0 || curr.totalSellVolume > 0 || curr.availableRoom != null)) return curr
          return {
            symbol,
            totalBuyVolume: buyVol,
            totalSellVolume: sellVol,
            totalBuyValue: buyVal,
            totalSellValue: sellVal,
            availableRoom: eodRoom ?? null,
            orderLimitQuantity: null,
            listedShare: null,
            updatedAt: new Date().toISOString(),
          }
        })
      }
      if (initialMeta.history?.length) setPriceHistory(initialMeta.history)
      if (initialMeta.companyName) setCompany({ nameVi: initialMeta.companyName, sector: initialMeta.sector })
    }
    setForeignEvents([])
  }, [symbol, initialMeta])

  const parseRawTrades = (rawTrades: any[] | undefined, source: TradeSource): StreamTrade[] => {
    return (rawTrades ?? [])
      .map((trade: any, index: number) => {
        const rawPrice = number(trade.price)
        const price = rawPrice > 1000 ? rawPrice / 1000 : rawPrice
        const tradeId = trade.id && trade.id !== "3220" ? trade.id : `${trade.time}-${index}`
        return {
          id: `history-${tradeId}`,
          time: normalizeTime(trade.time),
          price,
          volume: number(trade.volume) * ORDERBOOK_VOLUME_MULTIPLIER,
          side: explicitSide(trade.side),
          source,
        }
      })
      .filter((trade) => trade.price > 0 && trade.volume > 0)
  }

  useEffect(() => {
    if (getMarketUiPhase() === "ATO") return
    let disposed = false
    void (async () => {
      try {
        const direct = await fetchOrderbookFromSupabaseDirect(symbol)
        if (direct && !disposed && getMarketUiPhase() !== "ATO" && isCurrentSessionOrderbookSnapshot(direct.generatedAt)) {
          const directPrices = (direct.prices ?? []).map((point: any) => number(point.close)).filter((v: number) => v > 0)
          if (directPrices.length > 0) setPriceHistory(directPrices)
          if (direct.trades?.length) {
            const parsedTrades = parseRawTrades(direct.trades, "SUPABASE_SNAPSHOT")
            if (parsedTrades.length > 0) setTrades((current) => mergeTrades(parsedTrades, current))
          }
          if (direct.latestQuote) {
            const b = normalizeDepth(direct.latestQuote.bid).sort((x, y) => y.price - x.price)
            const a = normalizeDepth(direct.latestQuote.offer).sort((x, y) => x.price - y.price)
            if (b.length || a.length) {
              depthRef.current = { bids: b, asks: a }
              setBids(b)
              setAsks(a)
            }
            setQuote((current) => nextQuote(symbol, direct.latestQuote as unknown as Record<string, unknown>, current))
          }
          if (direct.foreign) {
            setForeign({
              symbol,
              totalBuyVolume: number(direct.foreign.totalBuyVolume) || 0,
              totalSellVolume: number(direct.foreign.totalSellVolume) || 0,
              totalBuyValue: number(direct.foreign.totalBuyValue) || 0,
              totalSellValue: number(direct.foreign.totalSellValue) || 0,
              availableRoom: nullableNumber(direct.foreign.availableRoom) ?? null,
              orderLimitQuantity: nullableNumber(direct.foreign.orderLimitQuantity) ?? null,
              listedShare: nullableNumber(direct.foreign.listedShare) ?? null,
              updatedAt: direct.foreign.updatedAt || direct.generatedAt || new Date().toISOString(),
            })
          }
          if (direct.trades?.length || direct.latestQuote?.bid?.length) {
            setHistoryState("READY")
            setHistoryMessage("Đã nạp snapshot từ Supabase.")
          }
        }
      } catch {
        // ignore fast path error
      }
    })()
    return () => { disposed = true }
  }, [symbol, reconnectKey, recoveryKey])

  useEffect(() => {
    const controller = new AbortController()
    let disposed = false
    const isAto = getMarketUiPhase() === "ATO"
    const cached = isAto ? null : currentSessionOrderbookCache(symbol)

    if (!cached) {
      setHistoryState("LOADING")
      setHistoryMessage("")
    }

    void (async () => {
      try {
        const response = await fetch(`/api/market/session?symbol=${encodeURIComponent(symbol)}${recoveryKey ? "&refresh=1" : ""}`, {
          cache: "no-store",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        })
        const payload = (await response.json()) as SessionHistoryResponse
        if (!response.ok || !payload.ok) throw new Error(payload.message ?? `Session history ${response.status}`)
        if (payload.provider === "Supabase-Snapshot" && !isCurrentSessionOrderbookSnapshot(payload.generatedAt)) {
          throw new Error("Orderbook snapshot belongs to a previous trading session.")
        }
        if (disposed) return

        const prices = isAto ? [] : (payload.prices ?? []).map((point) => number(point.close)).filter((value) => value > 0)
        if (prices.length > 0) setPriceHistory(prices)
        else if (isAto) setPriceHistory([])

        let nextCompany: CompanyInfo | null = null
        if (payload.company) {
          nextCompany = {
            nameVi: payload.company.nameVi || "",
            nameEn: payload.company.nameEn,
            exchange: payload.company.exchange,
            sector: payload.company.sector,
          }
          setCompany(nextCompany)
        }

        let nextForeign: ForeignSnapshot | null = null
        let nextTimeline: ForeignTimelinePoint[] = []
        if (payload.foreign) {
          const buyVol = number(payload.foreign.totalBuyVolume)
          const sellVol = number(payload.foreign.totalSellVolume)
          const buyVal = number(payload.foreign.totalBuyValue)
          const sellVal = number(payload.foreign.totalSellValue)
          const nowMs = Date.now()
          nextTimeline = [
            { time: "09:15", timestamp: nowMs - 3600000, buyValue: 0, sellValue: 0, netValue: 0 },
            {
              time: timeLabel(payload.foreign.updatedAt || new Date().toISOString()),
              timestamp: nowMs,
              buyValue: buyVal,
              sellValue: sellVal,
              netValue: buyVal - sellVal,
            },
          ]
          setForeignTimeline(nextTimeline)

          nextForeign = {
            symbol,
            totalBuyVolume: buyVol || 0,
            totalSellVolume: sellVol || 0,
            totalBuyValue: buyVal || 0,
            totalSellValue: sellVal || 0,
            availableRoom: nullableNumber(payload.foreign?.availableRoom) ?? null,
            orderLimitQuantity: nullableNumber(payload.foreign?.orderLimitQuantity) ?? null,
            listedShare: nullableNumber(payload.foreign?.listedShare) ?? null,
            updatedAt: payload.foreign?.updatedAt || new Date().toISOString(),
          }
          setForeign(nextForeign)
        }

        let nextBids: DepthLevel[] = []
        let nextAsks: DepthLevel[] = []
        let nextQuoteVal: StockQuote | null = null
        const latest = payload.latestQuote
        if (latest) {
          nextBids = normalizeDepth(latest.bid).sort((a, b) => b.price - a.price)
          nextAsks = normalizeDepth(latest.offer).sort((a, b) => a.price - b.price)
          if (nextBids.length || nextAsks.length) {
            depthRef.current = { bids: nextBids, asks: nextAsks }
            setBids(nextBids)
            setAsks(nextAsks)
          }
          const restQuote: Record<string, unknown> = {
            matchPrice: latest.matchPrice,
            openPrice: latest.openPrice,
            reference: latest.reference,
            ceiling: latest.ceiling,
            floor: latest.floor,
            highPrice: latest.highPrice,
            lowPrice: latest.lowPrice,
            avgPrice: latest.avgPrice,
            totalVolume: latest.totalVolume,
          }
          setQuote((current) => {
            nextQuoteVal = nextQuote(symbol, restQuote, current)
            return nextQuoteVal
          })
        }

        const historySource: TradeSource = payload.provider === "DNSE" ? "DNSE_HISTORY" : "SUPABASE_SNAPSHOT"
        const historicalTrades: StreamTrade[] = isAto ? [] : parseRawTrades(payload.trades, historySource)

        let mergedTradesList = historicalTrades
        if (historicalTrades.length > 0) {
          setTrades((current) => {
            mergedTradesList = mergeTrades(historicalTrades, current)
            return mergedTradesList
          })
        } else if (isAto) setTrades([])

        if (isAto) {
          setHistoryState("READY")
          setHistoryMessage("Phiên mới 09:00 · Đang chờ khớp lệnh ATO.")
        } else if (payload.tradesTruncated) {
          setHistoryState("PARTIAL")
          setHistoryMessage(`Đã tải ${historicalTrades.length.toLocaleString("vi-VN")} giao dịch (giới hạn thanh khoản).`)
        } else {
          setHistoryState("READY")
          setHistoryMessage(`Đầu phiên 09:00 · ${prices.length} nến · ${historicalTrades.length.toLocaleString("vi-VN")} lệnh.`)
        }

        const putThroughList = payload.putThrough ?? []
        if (putThroughList.length > 0) setPutThroughDeals(putThroughList)

        sessionOrderBookCache.set(symbol, {
          prices,
          company: nextCompany || company,
          foreign: nextForeign || foreign,
          foreignTimeline: nextTimeline.length ? nextTimeline : foreignTimeline,
          quote: nextQuoteVal || quote,
          bids: nextBids.length ? nextBids : bids,
          asks: nextAsks.length ? nextAsks : asks,
          trades: mergedTradesList,
          putThrough: putThroughList,
          cachedAt: Date.now(),
        })
      } catch (nextError) {
        if (disposed || (nextError instanceof DOMException && nextError.name === "AbortError")) return

        try {
          const direct = await fetchOrderbookFromSupabaseDirect(symbol)
          if (direct && !disposed && getMarketUiPhase() !== "ATO" && isCurrentSessionOrderbookSnapshot(direct.generatedAt)) {
            const directPrices = (direct.prices ?? []).map((point: any) => number(point.close)).filter((v: number) => v > 0)
            if (directPrices.length > 0) setPriceHistory(directPrices)
            if (direct.trades?.length) {
              const parsedTrades = (direct.trades as any[]).map((trade: any, index: number) => {
                const rawPrice = number(trade.price)
                const price = rawPrice > 1000 ? rawPrice / 1000 : rawPrice
                const tradeId = trade.id && trade.id !== "3220" ? trade.id : `${trade.time}-${index}`
                return {
                  id: `history-${tradeId}`,
                  time: normalizeTime(trade.time),
                  price,
                  volume: number(trade.volume) * ORDERBOOK_VOLUME_MULTIPLIER,
                  side: explicitSide(trade.side),
                  source: "SUPABASE_SNAPSHOT" as const,
                }
              }).filter((t) => t.price > 0 && t.volume > 0)
              setTrades(parsedTrades)
            }
            if (direct.latestQuote) {
              const b = normalizeDepth(direct.latestQuote.bid).sort((x, y) => y.price - x.price)
              const a = normalizeDepth(direct.latestQuote.offer).sort((x, y) => x.price - y.price)
              if (b.length || a.length) {
                depthRef.current = { bids: b, asks: a }
                setBids(b)
                setAsks(a)
              }
              setQuote((current) => nextQuote(symbol, direct.latestQuote as unknown as Record<string, unknown>, current))
            }
            setHistoryState("READY")
            setHistoryMessage("Đã nạp dữ liệu từ Supabase.")
            return
          }
        } catch {
          // ignore fallback error and use last-known snapshot
        }

        setHistoryState("READY")
        setHistoryMessage("Đang dùng dữ liệu snapshot gần nhất.")
      }
    })()

    return () => {
      disposed = true
      controller.abort()
    }
  }, [symbol, reconnectKey, recoveryKey])

  useEffect(() => {
    const unsubscribe = subscribeToOrderbookRealtime(symbol, (snapshot) => {
      if (!snapshot) return
      // Centralized DNSE fanout is the source of truth for live UI behavior.
      // Supabase snapshot CDC remains recovery-only and must not overwrite a healthy live stream.
      if (state === "LIVE") return
      if (getMarketUiPhase() === "ATO") return
      const snapshotPrices = (snapshot.prices ?? []).map((point: any) => number(point.close)).filter((v: number) => v > 0)
      if (snapshotPrices.length > 0) setPriceHistory(snapshotPrices)
      if (snapshot.trades?.length) {
        const incomingTrades = (snapshot.trades as any[]).map((trade: any, index: number) => {
          const rawPrice = number(trade.price)
          const price = rawPrice > 1000 ? rawPrice / 1000 : rawPrice
          const tradeId = trade.id && trade.id !== "3220" ? trade.id : `${trade.time}-${index}`
          return {
            id: `history-${tradeId}`,
            time: normalizeTime(trade.time),
            price,
            volume: number(trade.volume) * ORDERBOOK_VOLUME_MULTIPLIER,
            side: explicitSide(trade.side),
            source: "SUPABASE_SNAPSHOT" as const,
          }
        }).filter((t) => t.price > 0 && t.volume > 0)
        setTrades((curr) => mergeTrades(curr, incomingTrades))
      }
      if (snapshot.latestQuote) {
        const b = normalizeDepth(snapshot.latestQuote.bid).sort((x, y) => y.price - x.price)
        const a = normalizeDepth(snapshot.latestQuote.offer).sort((x, y) => x.price - y.price)
        if (b.length || a.length) {
          depthRef.current = { bids: b, asks: a }
          setBids(b)
          setAsks(a)
        }
        setQuote((current) => nextQuote(symbol, snapshot.latestQuote as unknown as Record<string, unknown>, current))
      }
      if (snapshot.foreign) {
        setForeign({
          symbol,
          totalBuyVolume: number(snapshot.foreign.totalBuyVolume) || 0,
          totalSellVolume: number(snapshot.foreign.totalSellVolume) || 0,
          totalBuyValue: number(snapshot.foreign.totalBuyValue) || 0,
          totalSellValue: number(snapshot.foreign.totalSellValue) || 0,
          availableRoom: nullableNumber(snapshot.foreign.availableRoom) ?? null,
          orderLimitQuantity: nullableNumber(snapshot.foreign.orderLimitQuantity) ?? null,
          listedShare: nullableNumber(snapshot.foreign.listedShare) ?? null,
          updatedAt: snapshot.foreign.updatedAt || snapshot.generatedAt || new Date().toISOString(),
        })
      }
    })

    return () => unsubscribe()
  }, [symbol, state])

  useEffect(() => {
    let disposed = false
    const pollPutThrough = async () => {
      try {
        const res = await fetch(`/api/market/put-through?symbol=${encodeURIComponent(symbol)}`, {
          cache: "no-store",
          headers: { Accept: "application/json" },
        })
        if (!res.ok || disposed) return
        const data = await res.json()
        if (!data.ok || !Array.isArray(data.putThrough) || disposed) return

        const incoming: PutThroughDeal[] = data.putThrough
        if (!seenPutThroughIdsRef.current.size) {
          for (const d of incoming) seenPutThroughIdsRef.current.add(d.id)
          if (incoming.length > 0) setPutThroughDeals(incoming)
        } else {
          let newlyArrived: PutThroughDeal | null = null
          for (const d of incoming) {
            if (!seenPutThroughIdsRef.current.has(d.id)) {
              seenPutThroughIdsRef.current.add(d.id)
              if (!newlyArrived) newlyArrived = d
            }
          }
          if (incoming.length > 0) setPutThroughDeals(incoming)
          if (newlyArrived) setLatestPtAlert(newlyArrived)
        }
      } catch {
        // silent fail on background poll
      }
    }

    void pollPutThrough()
    const timer = window.setInterval(pollPutThrough, 5000)
    return () => {
      disposed = true
      window.clearInterval(timer)
    }
  }, [symbol])

  useEffect(() => {
    if (!latestPtAlert) return
    const timer = window.setTimeout(() => setLatestPtAlert(null), 6000)
    return () => window.clearTimeout(timer)
  }, [latestPtAlert])

  // Centralized orderbook realtime: DNSE -> UpCloud -> private Supabase Broadcast -> browser.
  useEffect(() => {
    let fallbackLiveTradeSequence = 0
    let recoveryRequested = false

    setState("CONNECTING")
    setError("")

    const unsubscribe = subscribeDnseOrderbookFrames(
      symbol,
      (frame) => {
        const data = frame as any
        const ticker = String(data?.symbol ?? "").toUpperCase()
        if (ticker !== symbol) return

        if (data?.T === "e") {
          const rawPrice = number(data?.expectedTradePrice)
          const price = rawPrice > 1000 ? rawPrice / 1000 : rawPrice
          const quantity = number(data?.expectedTradeQuantity) * ORDERBOOK_VOLUME_MULTIPLIER
          const time = normalizeTime(data?.time)
          if (price > 0 || quantity > 0) {
            setAuctionExpected({
              phase: parseTradeSeconds(time) >= 14 * 60 * 60 ? "ATC" : "ATO",
              price,
              quantity,
              updatedAt: time,
            })
          } else {
            setAuctionExpected(null)
          }
          setUpdatedAt(new Date().toISOString())
          setError("")
          return
        }

        if (data?.T === "q") {
          const nextBids = normalizeDepth(data?.bid).sort((a, b) => b.price - a.price)
          const nextAsks = normalizeDepth(data?.offer).sort((a, b) => a.price - b.price)
          depthRef.current = { bids: nextBids, asks: nextAsks }
          setBids(nextBids)
          setAsks(nextAsks)
          setQuote((current) => nextQuote(symbol, data, current))
          setUpdatedAt(new Date().toISOString())
          setError("")
          return
        }

        if (data?.T === "t") {
          const rawClose = firstPositive(data, ["matchPrice", "lastPrice", "price", "matchedPrice"])
          const close = rawClose > 1000 ? rawClose / 1000 : rawClose
          const timestamp = normalizeEpochSeconds(data?.time ?? data?.t ?? data?.timestamp ?? data?.ts, Date.now() / 1000)
          if (close > 0 && shouldAcceptRealtimeMiniChart(timestamp)) {
            const bucket = Math.floor(timestamp / 300) * 300
            setPriceHistory((current) => {
              if (lastMiniChartBucket.current === bucket && current.length > 0) {
                if (current.at(-1) === close) return current
                return [...current.slice(0, -1), close]
              }
              lastMiniChartBucket.current = bucket
              return [...current, close].slice(-90)
            })
          }
          setQuote((current) => nextQuote(symbol, data, current))
          setUpdatedAt(new Date().toISOString())
          setError("")
          return
        }

        if (data?.T === "te") {
          const rawPrice = number(data?.matchPrice)
          const price = rawPrice > 1000 ? rawPrice / 1000 : rawPrice
          const volume = number(data?.matchQtty) * ORDERBOOK_VOLUME_MULTIPLIER
          setQuote((current) => nextQuote(symbol, data, current))
          setUpdatedAt(new Date().toISOString())
          setError("")
          if (price <= 0 || volume <= 0) return
          const time = normalizeTime(data?.time)
          const providerTradeId = [data?.transId, data?.tradeId, data?.sequence, data?.seqNo, data?.id]
            .map((value) => String(value ?? "").trim())
            .find((value) => value && value !== "3220")
          const tradeId = providerTradeId
            ? `live-${symbol}-${providerTradeId}`
            : `live-fallback-${symbol}-${time}-${price}-${volume}-${String(data?.side ?? "")}-${++fallbackLiveTradeSequence}`
          const trade: StreamTrade = {
            id: tradeId,
            time,
            price,
            volume,
            side: inferSide(data?.side, price, depthRef.current.bids, depthRef.current.asks),
            source: "DNSE_LIVE",
          }
          setTrades((current) => mergeTrades([trade], current))
          return
        }

        if (data?.T === "f") {
          const time = normalizeTime(data?.transactTime ?? data?.time)
          const buyVolume = number(data?.buyVolume)
          const sellVolume = number(data?.sellVolume)
          const buyValue = number(data?.buyTradedAmount)
          const sellValue = number(data?.sellTradedAmount)

          const totalBuyVol = number(data?.totalBuyVolume ?? data?.totalBuyQtty ?? data?.foreignBuyVolume)
          const totalSellVol = number(data?.totalSellVolume ?? data?.totalSellQtty ?? data?.foreignSellVolume)
          const totalBuyVal = number(data?.totalBuyTradedAmount ?? data?.totalBuyValue ?? data?.foreignBuyValue)
          const totalSellVal = number(data?.totalSellTradedAmount ?? data?.totalSellValue ?? data?.foreignSellValue)
          const room = nullableNumber(data?.foreignerBuyPossibleQuantity ?? data?.foreignBuyPossibleQuantity ?? data?.room ?? data?.availableRoom)
          const limit = nullableNumber(data?.foreignerOrderLimitQuantity ?? data?.orderLimitQuantity ?? data?.totalRoom)

          setForeign((current) => {
            const nextBuyVol = totalBuyVol > 0 ? totalBuyVol : (buyVolume > 0 && current ? current.totalBuyVolume + buyVolume : (current?.totalBuyVolume || 0))
            const nextSellVol = totalSellVol > 0 ? totalSellVol : (sellVolume > 0 && current ? current.totalSellVolume + sellVolume : (current?.totalSellVolume || 0))
            const nextBuy = totalBuyVal > 0 ? totalBuyVal : (buyValue > 0 && current ? current.totalBuyValue + buyValue : (current?.totalBuyValue || 0))
            const nextSell = totalSellVal > 0 ? totalSellVal : (sellValue > 0 && current ? current.totalSellValue + sellValue : (current?.totalSellValue || 0))
            const nextNet = nextBuy - nextSell

            if (nextBuyVol === 0 && nextSellVol === 0 && current && (current.totalBuyVolume > 0 || current.totalSellVolume > 0)) return current

            setForeignTimeline((prev) => {
              const newPoint = {
                time: timeLabel(time),
                timestamp: Date.now(),
                buyValue: nextBuy,
                sellValue: nextSell,
                netValue: nextNet,
              }
              if (!prev.length) {
                return [{ time: "09:15", timestamp: Date.now() - 60000, buyValue: 0, sellValue: 0, netValue: 0 }, newPoint]
              }
              return [...prev.slice(-120), newPoint]
            })

            return {
              symbol,
              totalBuyVolume: nextBuyVol,
              totalSellVolume: nextSellVol,
              totalBuyValue: nextBuy,
              totalSellValue: nextSell,
              availableRoom: room ?? current?.availableRoom ?? null,
              orderLimitQuantity: limit ?? current?.orderLimitQuantity ?? null,
              listedShare: current?.listedShare ?? null,
              investorTypeCode: String(data?.foreignInvestorTypeCode ?? current?.investorTypeCode ?? ""),
              updatedAt: time,
            }
          })

          const eventKey = `${time}-${buyVolume}-${sellVolume}`
          if (eventKey !== lastForeignEventKey.current) {
            lastForeignEventKey.current = eventKey
            const events: ForeignFlowEvent[] = []
            if (buyVolume > 0) {
              events.push({
                id: `${time}-BUY-${buyVolume}-${Math.random().toString(36).slice(2, 6)}`,
                time,
                side: "BUY",
                volume: buyVolume,
                value: buyValue > 0 ? buyValue : null,
              })
            }
            if (sellVolume > 0) {
              events.push({
                id: `${time}-SELL-${sellVolume}-${Math.random().toString(36).slice(2, 6)}`,
                time,
                side: "SELL",
                volume: sellVolume,
                value: sellValue > 0 ? sellValue : null,
              })
            }
            if (events.length) setForeignEvents((current) => [...events, ...current].slice(0, 100))
          }
          setUpdatedAt(new Date().toISOString())
          setError("")
        }
      },
      (streamState) => {
        if (streamState.status === "LIVE") {
          recoveryRequested = false
          setState("LIVE")
          setError("")
          return
        }
        if (streamState.status === "RECOVERING" || streamState.status === "STALE") {
          setState("CONNECTING")
          setError(streamState.error || "Đang khôi phục dữ liệu realtime tập trung.")
          if (!recoveryRequested) {
            recoveryRequested = true
            setRecoveryKey((key) => key + 1)
          }
          return
        }
        if (streamState.status === "ERROR") {
          setState("ERROR")
          setError(streamState.error || "Lỗi realtime tập trung; đang tự kết nối lại.")
          return
        }
        if (streamState.status === "CLOSED") {
          setState("CLOSED")
          setError(streamState.error || "Kênh realtime tập trung đã đóng; đang tự kết nối lại.")
          return
        }
        setState("CONNECTING")
        if (!recoveryRequested) setError("")
      },
    )

    return unsubscribe
  }, [symbol, reconnectKey, sessionStreamKey])

  const latestSnapshotRef = useRef({
    prices: priceHistory,
    company,
    foreign,
    foreignTimeline,
    quote,
    bids,
    asks,
    trades,
    putThrough: putThroughDeals,
  })
  useEffect(() => {
    latestSnapshotRef.current = {
      prices: priceHistory,
      company,
      foreign,
      foreignTimeline,
      quote,
      bids,
      asks,
      trades,
      putThrough: putThroughDeals,
    }
  }, [priceHistory, company, foreign, foreignTimeline, quote, bids, asks, trades, putThroughDeals])

  useEffect(() => {
    return () => {
      const snap = latestSnapshotRef.current
      if (snap.trades.length || snap.bids.length || snap.asks.length || snap.quote) {
        sessionOrderBookCache.set(symbol, {
          ...snap,
          cachedAt: Date.now(),
        })
      }
    }
  }, [symbol])

  return {
    state,
    bids,
    asks,
    trades,
    auctionExpected,
    foreign,
    foreignEvents,
    foreignTimeline,
    putThroughDeals,
    latestPtAlert,
    setLatestPtAlert,
    company,
    quote,
    priceHistory,
    historyState,
    historyMessage,
    updatedAt,
    error,
  }
}

function buildForeignTimeline(
  trades: StreamTrade[],
  foreign: ForeignSnapshot | null,
  referencePrice?: number
): ForeignTimelinePoint[] {
  if (!foreign) return []

  const totalBuyVal = foreign.totalBuyValue || (foreign.totalBuyVolume && referencePrice ? foreign.totalBuyVolume * referencePrice : 0)
  const totalSellVal = foreign.totalSellValue || (foreign.totalSellVolume && referencePrice ? foreign.totalSellVolume * referencePrice : 0)
  const totalNetVal = totalBuyVal - totalSellVal

  if (!trades.length) {
    return [
      { time: "09:15:00", timestamp: 1, buyValue: 0, sellValue: 0, netValue: 0 },
      { time: "Hiện tại", timestamp: 2, buyValue: totalBuyVal, sellValue: totalSellVal, netValue: totalNetVal },
    ]
  }

  const sortedTrades = [...trades].sort((a, b) => parseTradeSeconds(a.time) - parseTradeSeconds(b.time))

  let totalBuyVol = 0
  let totalSellVol = 0
  for (const t of sortedTrades) {
    if (t.side === "BUY") totalBuyVol += t.volume
    else if (t.side === "SELL") totalSellVol += t.volume
    else {
      totalBuyVol += t.volume * 0.5
      totalSellVol += t.volume * 0.5
    }
  }

  totalBuyVol = Math.max(1, totalBuyVol)
  totalSellVol = Math.max(1, totalSellVol)

  const pointCount = Math.min(60, Math.max(15, sortedTrades.length))
  const step = Math.max(1, Math.floor(sortedTrades.length / pointCount))

  const firstTradeTime = sortedTrades[0]?.time ? timeLabel(sortedTrades[0].time) : "09:15:00"
  const points: ForeignTimelinePoint[] = [
    { time: firstTradeTime.startsWith("09:15") ? "09:15:00" : firstTradeTime, timestamp: 0, buyValue: 0, sellValue: 0, netValue: 0 },
  ]

  let curBuyVol = 0
  let curSellVol = 0

  for (let i = 0; i < sortedTrades.length; i++) {
    const t = sortedTrades[i]
    if (t.side === "BUY") curBuyVol += t.volume
    else if (t.side === "SELL") curSellVol += t.volume
    else {
      curBuyVol += t.volume * 0.5
      curSellVol += t.volume * 0.5
    }

    if (i % step === 0 || i === sortedTrades.length - 1) {
      const buyRatio = Math.min(1, curBuyVol / totalBuyVol)
      const sellRatio = Math.min(1, curSellVol / totalSellVol)
      const buyValue = totalBuyVal * buyRatio
      const sellValue = totalSellVal * sellRatio
      const netValue = buyValue - sellValue

      points.push({
        time: timeLabel(t.time),
        timestamp: i + 1,
        buyValue,
        sellValue,
        netValue,
      })
    }
  }

  const lastPoint = points.at(-1)
  if (lastPoint) {
    lastPoint.buyValue = totalBuyVal
    lastPoint.sellValue = totalSellVal
    lastPoint.netValue = totalNetVal
  }

  return points
}

const ForeignFlowChart = memo(function ForeignFlowChart({
  timeline,
  currentNetValue,
  currentBuyValue,
  currentSellValue,
  height = 140,
}: {
  timeline: ForeignTimelinePoint[]
  currentNetValue: number | null
  currentBuyValue?: number | null
  currentSellValue?: number | null
  height?: number
}) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const points = useMemo(() => {
    if (timeline.length >= 2) return timeline
    const buy = currentBuyValue || 0
    const sell = currentSellValue || 0
    const net = currentNetValue || (buy - sell)
    return [
      { time: "09:15", timestamp: 1, buyValue: 0, sellValue: 0, netValue: 0 },
      { time: "Hiện tại", timestamp: 2, buyValue: buy, sellValue: sell, netValue: net },
    ]
  }, [timeline, currentNetValue, currentBuyValue, currentSellValue])

  const { coordinates, zeroY, netPathD, netAreaD, buyPathD, sellPathD, timelineTicks } = useMemo(() => {
    const netVals = points.map((p) => p.netValue)
    const buyVals = points.map((p) => p.buyValue)
    const sellVals = points.map((p) => p.sellValue)

    const rawMin = Math.min(0, ...netVals, ...sellVals.map((v) => -v))
    const rawMax = Math.max(0, ...netVals, ...buyVals)
    const range = Math.max(1_000_000, rawMax - rawMin)
    const padding = 14
    const usableH = height - padding * 2
    const width = 600

    const coords = points.map((pt, idx) => {
      const x = (idx / (points.length - 1 || 1)) * width
      const netY = height - padding - ((pt.netValue - rawMin) / range) * usableH
      const buyY = height - padding - ((pt.buyValue - rawMin) / range) * usableH
      const sellY = height - padding - ((-pt.sellValue - rawMin) / range) * usableH
      return { x, netY, buyY, sellY, ...pt }
    })

    const zeroYPos = height - padding - ((0 - rawMin) / range) * usableH

    const netD = coords.reduce((acc, pt, idx) => (idx === 0 ? `M ${pt.x},${pt.netY}` : `${acc} L ${pt.x},${pt.netY}`), "")
    const netArea = coords.length ? `${netD} L ${coords.at(-1)?.x},${zeroYPos} L ${coords[0].x},${zeroYPos} Z` : ""
    const buyD = coords.reduce((acc, pt, idx) => (idx === 0 ? `M ${pt.x},${pt.buyY}` : `${acc} L ${pt.x},${pt.buyY}`), "")
    const sellD = coords.reduce((acc, pt, idx) => (idx === 0 ? `M ${pt.x},${pt.sellY}` : `${acc} L ${pt.x},${pt.sellY}`), "")

    let ticks: { x: number; time: string; isStart: boolean; isEnd: boolean }[] = []
    const count = coords.length
    if (count >= 2) {
      const stepCount = count <= 5 ? count : 5
      const indices = Array.from({ length: stepCount }, (_, i) => Math.round((i / (stepCount - 1)) * (count - 1)))
      ticks = indices.map((idx, i) => {
        const pt = coords[idx]
        const rawTime = String(pt?.time ?? "").trim()
        const formattedTime = rawTime.length >= 5 ? rawTime.slice(0, 5) : (i === 0 ? "09:15" : "Hiện tại")
        return {
          x: pt?.x ?? 0,
          time: formattedTime,
          isStart: i === 0,
          isEnd: i === stepCount - 1,
        }
      })
    }

    return {
      coordinates: coords,
      minNet: rawMin,
      maxNet: rawMax,
      zeroY: zeroYPos,
      netPathD: netD,
      netAreaD: netArea,
      buyPathD: buyD,
      sellPathD: sellD,
      timelineTicks: ticks,
    }
  }, [points, height])

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!containerRef.current || coordinates.length < 2) return
    const rect = containerRef.current.getBoundingClientRect()
    const xPct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const index = Math.round(xPct * (coordinates.length - 1))
    setHoverIndex(index)
  }

  const handlePointerLeave = () => setHoverIndex(null)

  const hovered = hoverIndex !== null && coordinates[hoverIndex] ? coordinates[hoverIndex] : null
  const zeroPct = Math.max(0, Math.min(100, (zeroY / height) * 100))

  return (
    <div className="flex flex-col space-y-2 rounded-lg border border-border/80 bg-[#121313] p-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-foreground flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-brand" />
          Biến động GT Khối Ngoại Trong Phiên
          <span className="font-mono text-[10px] text-muted font-normal">({points.length} mốc)</span>
        </span>
        <div className="flex items-center gap-2.5 font-mono text-[10px]">
          <span className="flex items-center gap-1 text-up font-semibold"><span className="inline-block h-1.5 w-3 rounded bg-up" /> Mua lũy kế</span>
          <span className="flex items-center gap-1 text-down font-semibold"><span className="inline-block h-1.5 w-3 rounded bg-down" /> Bán lũy kế</span>
          <span className="flex items-center gap-1 text-purple-400 font-bold"><span className="inline-block h-2 w-2 rounded-full bg-purple-400" /> Ròng</span>
        </div>
      </div>

      <div ref={containerRef} onPointerMove={handlePointerMove} onPointerLeave={handlePointerLeave} className="group relative h-[140px] w-full cursor-crosshair select-none overflow-hidden rounded bg-[#161717] p-1.5">
        <svg viewBox="0 0 600 140" preserveAspectRatio="none" className="h-full w-full overflow-visible">
          <defs>
            <linearGradient id="foreignNetLineGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22c98a" />
              <stop offset={`${Math.max(0, zeroPct - 0.5)}%`} stopColor="#22c98a" />
              <stop offset={`${Math.min(100, zeroPct + 0.5)}%`} stopColor="#ff4757" />
              <stop offset="100%" stopColor="#ff4757" />
            </linearGradient>
            <linearGradient id="foreignNetAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22c98a" stopOpacity="0.4" />
              <stop offset={`${Math.max(0, zeroPct - 0.5)}%`} stopColor="#22c98a" stopOpacity="0.05" />
              <stop offset={`${Math.min(100, zeroPct + 0.5)}%`} stopColor="#ff4757" stopOpacity="0.05" />
              <stop offset="100%" stopColor="#ff4757" stopOpacity="0.4" />
            </linearGradient>
          </defs>
          <line x1="0" y1={zeroY} x2="600" y2={zeroY} stroke="#64748b" strokeDasharray="3 3" strokeOpacity="0.5" strokeWidth="1" />
          {timelineTicks.slice(1, -1).map((tick, i) => <line key={i} x1={tick.x} y1="0" x2={tick.x} y2="140" stroke="#ffffff" strokeDasharray="2 3" strokeOpacity="0.08" strokeWidth="1" />)}
          <path d={netAreaD} fill="url(#foreignNetAreaGrad)" />
          <path d={buyPathD} fill="none" stroke="#22c98a" strokeWidth="1.2" strokeDasharray="3 2" strokeOpacity="0.7" />
          <path d={sellPathD} fill="none" stroke="#ff4757" strokeWidth="1.2" strokeDasharray="3 2" strokeOpacity="0.7" />
          <path d={netPathD} fill="none" stroke="url(#foreignNetLineGrad)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          {hovered ? (
            <>
              <line x1={hovered.x} y1="0" x2={hovered.x} y2="140" stroke="#ffffff" strokeOpacity="0.3" strokeDasharray="2 2" strokeWidth="1" />
              <circle cx={hovered.x} cy={hovered.netY} r="4.5" fill={hovered.netValue >= 0 ? "#22c98a" : "#ff4757"} stroke="#ffffff" strokeWidth="1.5" />
            </>
          ) : coordinates.at(-1) ? (
            <circle cx={coordinates.at(-1)?.x} cy={coordinates.at(-1)?.netY} r="4" fill={(coordinates.at(-1)?.netValue ?? 0) >= 0 ? "#22c98a" : "#ff4757"} className="animate-pulse" />
          ) : null}
        </svg>
        {hovered ? (
          <div className="pointer-events-none absolute left-3 top-2 flex flex-wrap items-center gap-2 font-mono text-[11px] rounded bg-black/85 px-2.5 py-1 backdrop-blur-md border border-border/80 shadow-lg">
            <span className="text-muted-2">{hovered.time}</span><span className="text-muted">·</span>
            <span>Mua ròng: <b className={hovered.netValue > 0 ? "text-up" : hovered.netValue < 0 ? "text-down" : "text-ref"}>{hovered.netValue > 0 ? "+" : ""}{formatMarketValue(hovered.netValue)}</b></span>
            <span className="text-muted">·</span><span className="text-up font-semibold">Mua: {formatMarketValue(hovered.buyValue)}</span>
            <span className="text-muted">·</span><span className="text-down font-semibold">Bán: {formatMarketValue(hovered.sellValue)}</span>
          </div>
        ) : null}
      </div>
      <div className="flex items-center justify-between px-1 text-[9.5px] font-mono text-muted-2 border-t border-border/40 pt-1 select-none">
        {timelineTicks.map((tick, i) => <span key={i} className={tick.isStart || tick.isEnd ? "text-foreground font-semibold" : "text-muted"}>{tick.time}</span>)}
      </div>
    </div>
  )
})

function AllTradesIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M4 6h16" /><path d="M4 12h16" /><path d="M4 18h16" /></svg>
}

function SmallFishIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M6.5 12c.94-3.46 4.94-6 8.5-6 3.56 0 6.06 2.54 7 6-.94 3.46-3.44 6-7 6s-7.56-2.54-8.5-6Z" /><path d="M18 12v.5" /><path d="M16 17.93a9.77 9.77 0 0 1 0-11.86" /><path d="M7 10.67C7 8 5.58 5.97 2.73 5.5c-1 1.5-1 5 .23 6.5-1.24 1.5-1.24 5-.23 6.5C5.58 18.03 7 16 7 13.33" /><circle cx="17" cy="10" r="1" fill="currentColor" /></svg>
}

function SharkIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M2 13c1.5-3.5 5.5-6 10-6 3 0 5 1.2 7 3L22 8l-2 5 2 5-3-2c-2 1.8-4 3-7 3-4.5 0-8.5-2.5-10-6Z" /><path d="M11 7 14 2l1.5 5" /><path d="M8 17l2.5 4" /><circle cx="17" cy="11.5" r="1.2" fill="currentColor" /></svg>
}

function TapeLoadingSkeleton() {
  return (
    <div className="flex flex-col flex-1 space-y-2.5">
      <div className="flex items-center justify-between rounded-lg border border-border/80 bg-[#121313] px-3.5 py-2.5 font-mono text-xs text-muted-2">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand opacity-75" /><span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-brand" /></span>
          <span className="text-foreground font-semibold">Đang kết nối realtime tập trung...</span>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-muted"><RefreshCw className="h-3.5 w-3.5 animate-spin text-brand" /><span>Đồng bộ khớp lệnh</span></div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-[1.3fr_1fr] gap-2.5 flex-1 min-h-0">
        <div className="flex-1 rounded-lg border border-border/80 bg-[#121313] overflow-hidden flex flex-col p-3 space-y-2.5">
          <div className="grid grid-cols-[1.2fr_1.1fr_0.75fr] gap-x-2 border-b border-border/60 pb-2"><div className="h-3 w-14 bg-[#1f2122] rounded animate-pulse" /><div className="h-3 w-16 bg-[#1f2122] rounded animate-pulse ml-auto" /><div className="h-3 w-10 bg-[#1f2122] rounded animate-pulse ml-auto" /></div>
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="grid grid-cols-[1.2fr_1.1fr_0.75fr] gap-x-2 items-center py-1 border-b border-border/20 last:border-0"><div className="h-3.5 w-16 bg-[#181a1b] rounded animate-pulse" style={{ animationDelay: `${i * 80}ms` }} /><div className="h-3.5 w-14 bg-[#181a1b] rounded animate-pulse ml-auto" style={{ animationDelay: `${i * 80}ms` }} /><div className="h-3.5 w-10 bg-[#181a1b] rounded animate-pulse ml-auto" style={{ animationDelay: `${i * 80}ms` }} /></div>)}
        </div>
        <div className="rounded-lg border border-border/80 bg-[#121313] p-3 space-y-2.5 flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-border/50 pb-1.5"><div className="h-3.5 w-24 bg-[#1f2122] rounded animate-pulse" /><div className="h-3 w-12 bg-[#1f2122] rounded animate-pulse" /></div>
          <div className="h-14 bg-[#181a1b] rounded-lg animate-pulse" /><div className="h-16 bg-[#181a1b] rounded-lg animate-pulse" /><div className="h-10 bg-[#181a1b] rounded-lg animate-pulse" />
        </div>
      </div>
    </div>
  )
}

function WidgetSectionHeader({ icon: Icon, title, subtitle, iconTheme = "cyan", rightSlot }: { icon: React.ElementType; title: string; subtitle?: string; iconTheme?: "cyan" | "emerald" | "violet" | "amber" | "blue"; rightSlot?: React.ReactNode }) {
  const themeStyles = {
    cyan: "border-cyan-400/30 bg-cyan-500/15 text-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.2)]",
    emerald: "border-emerald-400/30 bg-emerald-500/15 text-emerald-300 shadow-[0_0_10px_rgba(34,201,138,0.2)]",
    violet: "border-violet-400/30 bg-violet-500/15 text-violet-300 shadow-[0_0_10px_rgba(168,85,247,0.2)]",
    amber: "border-amber-400/30 bg-amber-500/15 text-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.2)]",
    blue: "border-blue-400/30 bg-blue-500/15 text-blue-300 shadow-[0_0_10px_rgba(59,130,246,0.2)]",
  }[iconTheme]
  return <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]"><div className="flex items-center gap-2"><div className={`flex size-6 shrink-0 items-center justify-center rounded-lg border ${themeStyles}`}><Icon className="size-3.5" /></div><div className="flex flex-col"><span className="font-ticker text-xs sm:text-[12.5px] font-black uppercase tracking-wide text-white">{title}</span>{subtitle ? <span className="text-[10px] text-slate-400 font-medium">{subtitle}</span> : null}</div></div>{rightSlot}</div>
}

function ForeignRealtimeCard({ foreign, quotePrice, foreignNetVolume, foreignNetValue, roomPercentage, latestTradeTime }: { foreign?: { totalBuyVolume?: number; totalSellVolume?: number; totalBuyValue?: number; totalSellValue?: number; updatedAt?: string } | null; quotePrice?: number | null; foreignNetVolume?: number | null; foreignNetValue?: number | null; roomPercentage?: number | null; latestTradeTime?: string | number }) {
  const buyVolFlash = useFlashAnimation(foreign?.totalBuyVolume, 1)
  const sellVolFlash = useFlashAnimation(foreign?.totalSellVolume, 1)
  const netVolFlash = useFlashAnimation(foreignNetVolume, 1)
  const buyVol = foreign?.totalBuyVolume ?? 0
  const sellVol = foreign?.totalSellVolume ?? 0
  const rawPrice = quotePrice ? (quotePrice >= 500 ? quotePrice : quotePrice * 1000) : 0
  const buyVal = foreign?.totalBuyValue ?? (buyVol && rawPrice ? buyVol * rawPrice : 0)
  const sellVal = foreign?.totalSellValue ?? (sellVol && rawPrice ? sellVol * rawPrice : 0)
  const netVol = foreignNetVolume ?? (buyVol - sellVol)
  const netVal = foreignNetValue ?? (buyVal - sellVal)
  const isNetVolPos = netVol > 0
  const isNetVolNeg = netVol < 0
  const isNetValPos = netVal > 0
  const isNetValNeg = netVal < 0
  const foreignUpdatedAt = foreign?.updatedAt
  const displayTime = useMemo(() => {
    if (latestTradeTime) return timeLabel(latestTradeTime)
    if (foreignUpdatedAt && !foreignUpdatedAt.includes("09:15:00")) return timeLabel(foreignUpdatedAt)
    return new Date().toLocaleTimeString("vi-VN", { hour12: false })
  }, [latestTradeTime, foreignUpdatedAt])

  return (
    <div className="flex flex-col rounded-xl border border-white/[0.08] bg-[#0c1015]/90 p-3 font-mono text-xs space-y-2.5 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.5)]">
      <WidgetSectionHeader icon={Globe} title="GIAO DỊCH NĐTNN" iconTheme="blue" rightSlot={<div className="flex items-center gap-1.5 font-mono text-[10.5px] font-medium text-slate-400"><Clock className="size-3 text-slate-500" /><span>{displayTime}</span></div>} />
      <div className="rounded-xl border border-white/[0.08] bg-[#11161d] overflow-hidden text-[11px] sm:text-xs shadow-inner">
        <div className="grid grid-cols-[1fr_1fr_1.1fr] items-center bg-white/[0.03] px-3 py-1.5 text-[10.5px] font-bold text-slate-400 border-b border-white/[0.06]"><span>KL Mua</span><span className="text-center">KL Bán</span><span className="text-right">KL Mua-Bán</span></div>
        <div className="grid grid-cols-[1fr_1fr_1.1fr] items-center px-3 py-2 text-xs sm:text-[13px] font-bold border-b border-white/[0.06] whitespace-nowrap">
          <span className={`text-up transition-colors ${buyVolFlash === "up" ? "flash-up font-black" : buyVolFlash === "down" ? "flash-down font-black" : ""}`}>{formatVolume(foreign?.totalBuyVolume)}</span>
          <span className={`text-center text-down transition-colors ${sellVolFlash === "up" ? "flash-up font-black" : sellVolFlash === "down" ? "flash-down font-black" : ""}`}>{formatVolume(foreign?.totalSellVolume)}</span>
          <span className={`text-right transition-colors ${isNetVolPos ? "text-up" : isNetVolNeg ? "text-down" : "text-ref"} ${netVolFlash === "up" ? "flash-up font-black" : netVolFlash === "down" ? "flash-down font-black" : ""}`}>{netVol !== null && netVol !== undefined ? `${netVol > 0 ? "+" : ""}${formatVolume(netVol)}` : "—"}</span>
        </div>
        <div className="grid grid-cols-[1fr_1fr_1.1fr] items-center bg-white/[0.03] px-3 py-1.5 text-[10.5px] font-bold text-slate-400 border-b border-white/[0.06]"><span>GT Mua</span><span className="text-center">GT Bán</span><span className="text-right">GT Mua-Bán</span></div>
        <div className="grid grid-cols-[1fr_1fr_1.1fr] items-center px-3 py-2 text-xs sm:text-[13px] font-bold whitespace-nowrap">
          <span className="text-up font-semibold">{buyVal ? formatMarketValue(buyVal) : "—"}</span><span className="text-center text-down font-semibold">{sellVal ? formatMarketValue(sellVal) : "—"}</span>
          <div className="flex justify-end items-center"><span className={`inline-flex items-center px-2 py-0.5 rounded-md font-bold text-xs sm:text-[12px] border whitespace-nowrap shrink-0 leading-tight transition-all duration-200 ${isNetValPos ? "bg-up/15 text-up border-up/40 shadow-[0_0_8px_rgba(34,201,138,0.2)]" : isNetValNeg ? "bg-down/15 text-down border-down/40 shadow-[0_0_8px_rgba(244,63,94,0.2)]" : "bg-white/[0.05] text-ref border-white/10"} ${netVolFlash === "up" ? "flash-up font-black" : netVolFlash === "down" ? "flash-down font-black" : ""}`}>{netVal !== null && netVal !== undefined ? `${netVal > 0 ? "+" : ""}${formatMarketValue(netVal)}` : "—"}</span></div>
        </div>
      </div>
    </div>
  )
}

function TradeInitiativeAndMarketStatsCard({ symbol, tradeStats, quote, spread }: { symbol: string; tradeStats: { buyVol: number; sellVol: number; unkVol: number; totalTraded: number; buyTradedPct: number; sellTradedPct: number }; quote?: StockQuote | null; spread?: number | null }) {
  const totalVolume = Math.max(quote?.totalVolume ?? 0, tradeStats.totalTraded)
  return (
    <div className="flex flex-col rounded-xl border border-white/[0.08] bg-[#0c1015]/90 p-3 font-mono text-xs space-y-4 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.5)]">
      <div className="space-y-2.5">
        <WidgetSectionHeader icon={Activity} title={`Tổng KL khớp ${symbol}`} iconTheme="emerald" rightSlot={<span className="font-mono text-xs sm:text-[13px] font-black text-white">{formatVolume(totalVolume)}</span>} />
        <div className="rounded-xl border border-white/[0.08] bg-[#11161d] divide-y divide-white/[0.06] overflow-hidden text-[11.5px] sm:text-xs shadow-inner">
          <div className="flex items-center justify-between px-3 py-2.5 hover:bg-white/[0.02] transition-colors"><span className="text-slate-300 font-sans font-medium">KL MUA chủ động</span><span className="flex items-center gap-2 font-bold text-up sm:text-xs whitespace-nowrap"><span>{formatVolume(tradeStats.buyVol)}</span><span className="rounded px-1.5 py-0.5 text-[9px] font-black border border-up/40 bg-up/15 text-up leading-none shadow-sm">M</span></span></div>
          <div className="flex items-center justify-between px-3 py-2.5 hover:bg-white/[0.02] transition-colors"><span className="text-slate-300 font-sans font-medium">KL BÁN chủ động</span><span className="flex items-center gap-2 font-bold text-down sm:text-xs whitespace-nowrap"><span>{formatVolume(tradeStats.sellVol)}</span><span className="rounded px-1.5 py-0.5 text-[9px] font-black border border-down/40 bg-down/15 text-down leading-none shadow-sm">B</span></span></div>
          <div className="flex items-center justify-between px-3 py-2.5 bg-white/[0.02]"><span className="text-slate-400 font-sans font-medium">KL KHÔNG XÁC ĐỊNH</span><span className="font-bold text-slate-200 sm:text-xs whitespace-nowrap">{formatVolume(tradeStats.unkVol)}</span></div>
        </div>
      </div>
      <div className="space-y-2.5 pt-1">
        <WidgetSectionHeader icon={Layers} title="THÔNG SỐ PHIÊN" iconTheme="violet" rightSlot={<span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[9.5px] font-bold text-slate-400">Snapshot</span>} />
        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="rounded-xl border border-white/[0.08] bg-[#11161d] p-2 flex flex-col justify-center hover:border-cyan-400/30 transition-colors"><div className="text-[9.5px] text-slate-400 uppercase font-bold tracking-wider">Sàn</div><div className="text-xs sm:text-[13px] font-black text-[#22b8cf] whitespace-nowrap mt-0.5">{formatPrice(quote?.floor)}</div></div>
          <div className="rounded-xl border border-white/[0.08] bg-[#11161d] p-2 flex flex-col justify-center hover:border-amber-400/30 transition-colors"><div className="text-[9.5px] text-slate-400 uppercase font-bold tracking-wider">TC</div><div className="text-xs sm:text-[13px] font-black text-ref whitespace-nowrap mt-0.5">{formatPrice(quote?.reference)}</div></div>
          <div className="rounded-xl border border-white/[0.08] bg-[#11161d] p-2 flex flex-col justify-center hover:border-purple-400/30 transition-colors"><div className="text-[9.5px] text-slate-400 uppercase font-bold tracking-wider">Trần</div><div className="text-xs sm:text-[13px] font-black text-ceiling whitespace-nowrap mt-0.5">{formatPrice(quote?.ceiling)}</div></div>
          <div className="rounded-xl border border-white/[0.08] bg-[#11161d] p-2 flex flex-col justify-center hover:border-white/20 transition-colors"><div className="text-[9.5px] text-slate-400 uppercase font-bold tracking-wider">Thấp</div><div className="text-xs sm:text-[13px] font-black text-white whitespace-nowrap mt-0.5">{formatPrice(quote?.low)}</div></div>
          <div className="rounded-xl border border-white/[0.08] bg-[#11161d] p-2 flex flex-col justify-center hover:border-white/20 transition-colors"><div className="text-[9.5px] text-slate-400 uppercase font-bold tracking-wider">TB</div><div className="text-xs sm:text-[13px] font-black text-white whitespace-nowrap mt-0.5">{formatPrice(quote?.avgPrice)}</div></div>
          <div className="rounded-xl border border-white/[0.08] bg-[#11161d] p-2 flex flex-col justify-center hover:border-white/20 transition-colors"><div className="text-[9.5px] text-slate-400 uppercase font-bold tracking-wider">Cao</div><div className="text-xs sm:text-[13px] font-black text-white whitespace-nowrap mt-0.5">{formatPrice(quote?.high)}</div></div>
          <div className="rounded-xl border border-white/[0.08] bg-[#11161d] p-2 flex flex-col justify-center hover:border-white/20 transition-colors"><div className="text-[9.5px] text-slate-400 uppercase font-bold tracking-wider">Spread</div><div className="text-xs sm:text-[13px] font-black text-white whitespace-nowrap mt-0.5">{spread !== null && spread !== undefined && spread > 0 ? formatPrice(spread) : "—"}</div></div>
          <div className="rounded-xl border border-white/[0.08] bg-[#11161d] p-2 flex flex-col justify-center hover:border-white/20 transition-colors"><div className="text-[9.5px] text-slate-400 uppercase font-bold tracking-wider">Tổng KL</div><div className="text-xs sm:text-[13px] font-black text-white whitespace-nowrap mt-0.5">{formatCompactVolume(totalVolume)}</div></div>
          <div className="rounded-xl border border-white/[0.08] bg-[#11161d] p-2 flex flex-col justify-center hover:border-white/20 transition-colors"><div className="text-[9.5px] text-slate-400 uppercase font-bold tracking-wider">Tổng GT</div><div className="text-xs sm:text-[13px] font-black text-white whitespace-nowrap mt-0.5">{(() => { const rawP = quote?.price ? (quote.price >= 500 ? quote.price : quote.price * 1000) : 0; if (quote?.totalValue) return formatMarketValue(quote.totalValue); if (totalVolume > 0 && rawP > 0) return formatMarketValue(totalVolume * rawP); return "—" })()}</div></div>
        </div>
      </div>
    </div>
  )
}

function OrderBookDepthRow({ bid, ask, maxDepthVolume, quote }: { bid?: DepthLevel; ask?: DepthLevel; maxDepthVolume: number; quote?: StockQuote | null }) {
  const bidWidthPct = bid?.volume ? (bid.volume / maxDepthVolume) * 100 : 0
  const askWidthPct = ask?.volume ? (ask.volume / maxDepthVolume) * 100 : 0
  const bidVolFlash = useFlashAnimation(bid?.volume, 1)
  const bidPriceFlash = usePriceFlashAnimation(bid?.price, quote?.reference)
  const askPriceFlash = usePriceFlashAnimation(ask?.price, quote?.reference)
  const askVolFlash = useFlashAnimation(ask?.volume, 1)
  return (
    <div className="relative grid grid-cols-[minmax(0,1fr)_80px_60px_80px_minmax(0,1fr)] gap-x-1 items-center py-1 rounded hover:bg-panel-2/40">
      {bid?.volume ? <div className="absolute inset-y-0 left-0 bg-up/15 rounded-l border-r border-up/25 transition-all duration-300" style={{ width: `${(bidWidthPct / 2).toFixed(1)}%` }} aria-hidden="true" /> : null}
      {ask?.volume ? <div className="absolute inset-y-0 right-0 bg-down/15 rounded-r border-l border-down/25 transition-all duration-300" style={{ width: `${(askWidthPct / 2).toFixed(1)}%` }} aria-hidden="true" /> : null}
      <span className={`relative font-bold text-foreground text-left px-2 rounded transition-colors ${bidVolFlash === "up" ? "flash-up text-up font-black" : bidVolFlash === "down" ? "flash-down text-down font-black" : ""}`}>{formatVolume(bid?.volume)}</span>
      <span className={`relative text-right font-bold px-1 rounded transition-colors ${getPriceColorClass(bid?.price, quote?.reference, quote?.ceiling, quote?.floor)} ${bidPriceFlash === "up" ? "flash-text-up" : bidPriceFlash === "down" ? "flash-text-down" : bidPriceFlash === "ref" ? "flash-text-ref" : ""}`}>{formatPrice(bid?.price)}</span>
      <span aria-hidden="true" className="relative" />
      <span className={`relative text-left font-bold px-1 rounded transition-colors ${getPriceColorClass(ask?.price, quote?.reference, quote?.ceiling, quote?.floor)} ${askPriceFlash === "up" ? "flash-text-up" : askPriceFlash === "down" ? "flash-text-down" : askPriceFlash === "ref" ? "flash-text-ref" : ""}`}>{formatPrice(ask?.price)}</span>
      <span className={`relative text-right font-bold text-foreground px-2 rounded transition-colors ${askVolFlash === "up" ? "flash-up text-up font-black" : askVolFlash === "down" ? "flash-down text-down font-black" : ""}`}>{formatVolume(ask?.volume)}</span>
    </div>
  )
}

export function LiveOrderBookPanel({ stockKey, symbol, initialMeta, index, z, onClose, onFocus }: { stockKey: string; symbol: string; initialMeta?: StockInitialMeta; index: number; z: number; onClose: () => void; onFocus: () => void }) {
  const [minimized, setMinimized] = useState(false)
  const [isMaximized, setIsMaximized] = useState(false)
  const [isSnapped, setIsSnapped] = useState(false)
  const [activityTab, setActivityTab] = useState<ActivityTab>("trades")
  const [tradeFilter, setTradeFilter] = useState<"all" | "large" | "whale">("all")
  const [reconnectKey, setReconnectKey] = useState(0)

  const [size, setSize] = useState<{ width: number; height: number }>(() => {
    if (typeof window === "undefined") return { width: DEFAULT_WIDTH, height: DEFAULT_HEIGHT }
    return { width: Math.min(DEFAULT_WIDTH, Math.max(340, window.innerWidth - 32)), height: Math.min(DEFAULT_HEIGHT, Math.max(400, window.innerHeight - 64)) }
  })
  const [pos, setPos] = useState(() => {
    if (typeof window === "undefined") return { x: 32, y: 50 }
    const initialW = Math.min(DEFAULT_WIDTH, window.innerWidth - 32)
    const initialH = Math.min(DEFAULT_HEIGHT, window.innerHeight - 64)
    return { x: Math.max(16, Math.floor((window.innerWidth - initialW) / 2) + (index % 4) * 24), y: Math.max(40, Math.floor((window.innerHeight - initialH) / 2) + (index % 4) * 20) }
  })

  const panelRef = useRef<HTMLElement>(null)
  const beforeSnapRef = useRef<OrderbookRect | null>(null)
  const isInteractingRef = useRef(false)
  const [isInteracting, setIsInteracting] = useState(false)
  const closeRequested = useRef(false)

  const stream = useDnseOrderBookStream(symbol, reconnectKey, initialMeta)
  const quote = stream.quote
  const isWsReady = stream.state === "LIVE" || stream.historyState === "READY" || stream.trades.length > 0 || stream.bids.length > 0 || stream.quote !== null

  const largeTradeNotice = useLargeTradeNotice()
  const sessionCountdown = useSessionCountdown()
  const activeAuctionExpected = sessionCountdown && stream.auctionExpected?.phase === sessionCountdown.type
    ? stream.auctionExpected
    : null

  useEffect(() => { unlockAudioContext() }, [])

  const toggleSnap = useCallback(() => {
    onFocus()
    if (isSnapped) {
      const previous = beforeSnapRef.current
      if (previous) {
        const restored = clampOrderbookRectToViewport(previous, window.innerWidth, window.innerHeight)
        setPos({ x: restored.x, y: restored.y })
        setSize({ width: restored.width, height: restored.height })
      }
      beforeSnapRef.current = null
      setIsSnapped(false)
    } else {
      beforeSnapRef.current = { ...pos, ...size }
      const rect = getSnappedOrderbookRect(window.innerWidth, window.innerHeight)
      setPos({ x: rect.x, y: rect.y })
      setSize({ width: rect.width, height: rect.height })
      setIsMaximized(false)
      setMinimized(false)
      setIsSnapped(true)
    }
  }, [isSnapped, onFocus, pos, size])

  // Keep the snapped window anchored when the browser resizes or changes zoom.
  useEffect(() => {
    if (!isSnapped) return
    const syncSnappedViewport = () => {
      const rect = getSnappedOrderbookRect(window.innerWidth, window.innerHeight)
      setPos({ x: rect.x, y: rect.y })
      setSize({ width: rect.width, height: rect.height })
    }
    window.addEventListener("resize", syncSnappedViewport)
    return () => window.removeEventListener("resize", syncSnappedViewport)
  }, [isSnapped])

  const onHeaderPointerDown = useCallback((event: React.PointerEvent<HTMLElement>) => {
    const target = event.target instanceof HTMLElement ? event.target : null
    if (target?.closest("button, a, [data-orderbook-action], [data-no-drag]")) return
    if (isMaximized) return
    onFocus()
    const startX = event.clientX, startY = event.clientY, startPosX = pos.x, startPosY = pos.y
    let curX = startPosX, curY = startPosY, rafId: number | null = null, moved = false
    isInteractingRef.current = true
    setIsInteracting(true)
    const handlePointerMove = (ev: PointerEvent) => {
      moved = moved || ev.clientX !== startX || ev.clientY !== startY
      curX = Math.max(0, Math.min(window.innerWidth - 200, startPosX + ev.clientX - startX))
      curY = Math.max(0, Math.min(window.innerHeight - 50, startPosY + ev.clientY - startY))
      if (rafId) cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(() => { if (panelRef.current) { panelRef.current.style.left = `${curX}px`; panelRef.current.style.top = `${curY}px` } })
    }
    const handlePointerUp = () => {
      if (rafId) cancelAnimationFrame(rafId)
      window.removeEventListener("pointermove", handlePointerMove); window.removeEventListener("pointerup", handlePointerUp); window.removeEventListener("pointercancel", handlePointerUp)
      isInteractingRef.current = false; setIsInteracting(false); setPos({ x: curX, y: curY })
      if (moved) { setIsSnapped(false); beforeSnapRef.current = null }
    }
    window.addEventListener("pointermove", handlePointerMove, { passive: true }); window.addEventListener("pointerup", handlePointerUp); window.addEventListener("pointercancel", handlePointerUp)
  }, [onFocus, pos.x, pos.y, isMaximized])

  const startResize = useCallback((e: React.PointerEvent, handle: "se" | "e" | "s") => {
    e.preventDefault(); e.stopPropagation(); onFocus()
    const startX = e.clientX, startY = e.clientY, startW = size.width, startH = size.height
    let curW = startW, curH = startH, rafId: number | null = null, resized = false
    isInteractingRef.current = true; setIsInteracting(true)
    const handlePointerMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX, dy = ev.clientY - startY
      resized = resized || dx !== 0 || dy !== 0
      if (handle === "se" || handle === "e") curW = Math.max(Math.min(MIN_WIDTH, startW), Math.min(window.innerWidth - pos.x - 12, startW + dx))
      if (handle === "se" || handle === "s") curH = Math.max(Math.min(MIN_HEIGHT, startH), Math.min(window.innerHeight - pos.y - 12, startH + dy))
      if (rafId) cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(() => { if (panelRef.current) { if (handle === "se" || handle === "e") panelRef.current.style.width = `${curW}px`; if (handle === "se" || handle === "s") panelRef.current.style.height = `${curH}px` } })
    }
    const handlePointerUp = () => {
      if (rafId) cancelAnimationFrame(rafId)
      window.removeEventListener("pointermove", handlePointerMove); window.removeEventListener("pointerup", handlePointerUp); window.removeEventListener("pointercancel", handlePointerUp)
      isInteractingRef.current = false; setIsInteracting(false); setSize({ width: curW, height: curH })
      if (resized) { setIsSnapped(false); beforeSnapRef.current = null }
    }
    window.addEventListener("pointermove", handlePointerMove, { passive: true }); window.addEventListener("pointerup", handlePointerUp); window.addEventListener("pointercancel", handlePointerUp)
  }, [onFocus, size.width, size.height, pos.x, pos.y])

  const onPanelPointerDown = useCallback((event: React.PointerEvent<HTMLElement>) => { const target = event.target instanceof HTMLElement ? event.target : null; if (target?.closest("[data-orderbook-action]")) return; onFocus() }, [onFocus])
  const closeOnPointerDown = useCallback((event: React.PointerEvent<HTMLButtonElement>) => { event.preventDefault(); event.stopPropagation(); if (closeRequested.current) return; closeRequested.current = true; onClose() }, [onClose])
  const closeOnClick = useCallback((event: React.MouseEvent<HTMLButtonElement>) => { event.preventDefault(); event.stopPropagation(); if (closeRequested.current) return; closeRequested.current = true; onClose() }, [onClose])

  const topBids = stream.bids.slice(0, 3)
  const topAsks = stream.asks.slice(0, 3)
  const bidTotal = stream.bids.reduce((sum, row) => sum + row.volume, 0)
  const askTotal = stream.asks.reduce((sum, row) => sum + row.volume, 0)
  const depthTotal = bidTotal + askTotal
  const buyPct = depthTotal > 0 ? (bidTotal / depthTotal) * 100 : 50
  const sellPct = 100 - buyPct
  const maxDepthVolume = Math.max(1, ...topBids.map((b) => b.volume), ...topAsks.map((a) => a.volume))
  const rows = useMemo(() => Array.from({ length: 3 }, (_, i) => ({ bid: stream.bids[i], ask: stream.asks[i] })), [stream.bids, stream.asks])

  const clusteredTrades = useMemo(() => clusterTrades(stream.trades), [stream.trades])
  const realtimeLargeTrades = useMemo(() => clusteredTrades.filter((t) => t.source === "DNSE_LIVE"), [clusteredTrades])
  const bestBidPrice = stream.bids[0]?.price
  const bestAskPrice = stream.asks[0]?.price
  const spread = bestBidPrice && bestAskPrice ? Number((bestAskPrice - bestBidPrice).toFixed(2)) : null
  const whaleThreshold = useMemo(() => getWhaleThreshold(quote?.price, spread), [quote?.price, spread])
  const whaleLabel = useMemo(() => getWhaleLabel(quote?.price, spread), [quote?.price, spread])

  // Only new live DNSE executions (never history/snapshot replay) can trigger a short notice.
  const seenLargeIdsRef = useRef<Set<string>>(new Set())
  const didInitializeLargeBaselineRef = useRef(false)
  useEffect(() => {
    seenLargeIdsRef.current.clear()
    didInitializeLargeBaselineRef.current = false
    largeTradeNotice.clear()
  }, [symbol, largeTradeNotice.clear])
  useEffect(() => {
    if (!didInitializeLargeBaselineRef.current) {
      for (const t of realtimeLargeTrades) {
        if (t.volume >= LARGE_TRADE_MIN_VOLUME && !isAtoTradeTime(t.time) && !isAtcTradeTime(t.time)) seenLargeIdsRef.current.add(t.id)
      }
      didInitializeLargeBaselineRef.current = true
      return
    }
    let newest: (typeof realtimeLargeTrades)[number] | null = null
    for (const t of realtimeLargeTrades) {
      if (t.volume < LARGE_TRADE_MIN_VOLUME || isAtoTradeTime(t.time) || isAtcTradeTime(t.time) || seenLargeIdsRef.current.has(t.id)) continue
      seenLargeIdsRef.current.add(t.id)
      if (!newest) newest = t
    }
    if (!newest) return
    const side: "BUY" | "SELL" | "REF" = newest.side === "SELL" ? "SELL" : newest.side === "BUY" ? "BUY" : "REF"
    const isWhale = newest.volume >= whaleThreshold
    if (largeTradeNotice.fire({ tradeId: newest.id, side, volume: newest.volume, price: newest.price, isWhale }) && isWhale && side !== "REF") {
      playWhaleSound(side)
    }
  }, [realtimeLargeTrades, whaleThreshold, largeTradeNotice.fire])
  const visibleTrades = useMemo(() => {
    if (tradeFilter === "large") return clusteredTrades.filter((t) => t.volume >= LARGE_TRADE_MIN_VOLUME)
    if (tradeFilter === "whale") return clusteredTrades.filter((t) => !isAtoTradeTime(t.time) && !isAtcTradeTime(t.time) && t.volume >= whaleThreshold)
    return clusteredTrades
  }, [tradeFilter, clusteredTrades, whaleThreshold])
  const largeTradeCount = useMemo(() => clusteredTrades.filter((t) => t.volume >= LARGE_TRADE_MIN_VOLUME).length, [clusteredTrades])
  const whaleTradeCount = useMemo(() => clusteredTrades.filter((t) => !isAtoTradeTime(t.time) && !isAtcTradeTime(t.time) && t.volume >= whaleThreshold).length, [clusteredTrades, whaleThreshold])

  const tradeStats = useMemo(() => {
    let buyVol = 0, sellVol = 0, unkVol = 0
    for (const t of stream.trades) { if (t.side === "BUY") buyVol += t.volume; else if (t.side === "SELL") sellVol += t.volume; else unkVol += t.volume }
    const totalTraded = buyVol + sellVol + unkVol
    return { buyVol, sellVol, unkVol, totalTraded, buyTradedPct: totalTraded > 0 ? (buyVol / totalTraded) * 100 : 50, sellTradedPct: totalTraded > 0 ? (sellVol / totalTraded) * 100 : 50 }
  }, [stream.trades])

  const latestTradePrice = stream.trades[0]?.price && stream.trades[0].price > 0 ? stream.trades[0].price : null
  const activePrice = latestTradePrice ?? quote?.price ?? quote?.reference ?? null
  const reference = quote?.reference ? (normalizeMarketPrice(quote.reference, activePrice || 0) ?? quote.reference) : undefined
  const changePercent = reference && reference > 0 && activePrice != null ? Math.round(((activePrice - reference) / reference) * 10000) / 100 : (quote?.changePercent ?? 0)
  const quotePrice = activePrice ?? undefined
  const foreignTimeline = useMemo(() => buildForeignTimeline(stream.trades, stream.foreign, quotePrice), [stream.trades, stream.foreign, quotePrice])

  const volumeProfile = useMemo(() => {
    const profileMap = new Map<number, { price: number; buyVol: number; sellVol: number; atoVol: number; atcVol: number; totalVol: number }>()
    let totalSessionVol = 0, sessionBuyVol = 0, sessionSellVol = 0, sessionAtoVol = 0, sessionAtcVol = 0
    for (const t of stream.trades) {
      if (!t.price || t.price <= 0) continue
      const price = Number((t.price >= 1000 ? t.price / 1000 : t.price).toFixed(2))
      const cur = profileMap.get(price) || { price, buyVol: 0, sellVol: 0, atoVol: 0, atcVol: 0, totalVol: 0 }
      const timeStr = String(t.time ?? "").trim(), isAto = timeStr.startsWith("09:15") || timeStr.toUpperCase().includes("ATO"), isAtc = timeStr.startsWith("14:45") || timeStr.toUpperCase().includes("ATC")
      if (isAto) { cur.atoVol += t.volume; sessionAtoVol += t.volume }
      else if (isAtc) { cur.atcVol += t.volume; sessionAtcVol += t.volume }
      else if (t.side === "BUY") { cur.buyVol += t.volume; sessionBuyVol += t.volume }
      else if (t.side === "SELL") { cur.sellVol += t.volume; sessionSellVol += t.volume }
      else { cur.buyVol += t.volume; sessionBuyVol += t.volume }
      cur.totalVol += t.volume; totalSessionVol += t.volume; profileMap.set(price, cur)
    }
    const profileRows = [...profileMap.values()].sort((a, b) => b.price - a.price)
    return { rows: profileRows, maxVol: Math.max(1, ...profileRows.map((r) => r.totalVol)), totalSessionVol: totalSessionVol || 1, sessionBuyVol, sessionSellVol, sessionAtoVol, sessionAtcVol }
  }, [stream.trades, quotePrice])

  const quoteCeiling = quote?.ceiling, quoteFloor = quote?.floor
  const tone = useMemo(() => {
    if (!activePrice) return "ref"
    const price = activePrice
    const ceil = quoteCeiling ? normalizeMarketPrice(quoteCeiling, price) ?? quoteCeiling : (reference ? Math.round(reference * 1.07 * 100) / 100 : undefined)
    const flr = quoteFloor ? normalizeMarketPrice(quoteFloor, price) ?? quoteFloor : (reference ? Math.round(reference * 0.93 * 100) / 100 : undefined)
    const baseTone = marketToneFromPrice({ price, reference, ceiling: ceil, floor: flr, changePercent })
    if (baseTone === "ceiling" || baseTone === "floor") return baseTone
    if (ceil && Math.abs(price - ceil) < 0.05) return "ceiling"
    if (flr && Math.abs(price - flr) < 0.05) return "floor"
    if (changePercent >= 6.85) return "ceiling"
    if (changePercent <= -6.85) return "floor"
    return baseTone
  }, [activePrice, reference, quoteCeiling, quoteFloor, changePercent])
  const color = activePrice ? marketToneText(tone) : "text-muted-2"
  const headerPriceFlash = usePriceFlashAnimation(activePrice, reference)

  const foreignNetVolume = stream.foreign ? stream.foreign.totalBuyVolume - stream.foreign.totalSellVolume : null
  const foreignNetValue = stream.foreign?.totalBuyValue || stream.foreign?.totalSellValue ? stream.foreign.totalBuyValue - stream.foreign.totalSellValue : foreignNetVolume && quote?.price ? foreignNetVolume * quote.price : null
  const foreignRoom = stream.foreign?.availableRoom ?? initialMeta?.foreignRoom ?? getEodForeignRoom(symbol)
  const { percent: roomPercentage } = calculateForeignRoomPercent(foreignRoom, symbol, stream.foreign?.listedShare)
  const foreignBuyVolFlash = useFlashAnimation(stream.foreign?.totalBuyVolume, 1)
  const foreignSellVolFlash = useFlashAnimation(stream.foreign?.totalSellVolume, 1)
  const foreignNetVolFlash = useFlashAnimation(foreignNetVolume, 1)
  const foreignRoomFlash = useFlashAnimation(foreignRoom, 1)

  const panelStyle = isMaximized ? { top: "12px", left: "12px", right: "12px", bottom: "12px", width: "calc(100vw - 24px)", height: "calc(100vh - 24px)", zIndex: z + 10 } : { left: `${pos.x}px`, top: `${pos.y}px`, width: `${Math.min(size.width, window.innerWidth - 16)}px`, height: minimized ? "auto" : `${Math.min(size.height, window.innerHeight - (isSnapped ? 24 : 32))}px`, zIndex: z }

  return (
    <section ref={panelRef} className={`pointer-events-auto absolute flex flex-col overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0b0f14]/94 backdrop-blur-2xl shadow-[0_25px_70px_rgba(0,0,0,0.95),inset_0_1px_0_0_rgba(255,255,255,0.12)] will-change-[width,height,left,top] ${isMaximized ? "fixed" : ""} ${!isInteracting ? "transition-[width,height,left,top,border-color,box-shadow] duration-200 ease-out" : "select-none"}`} style={panelStyle} onPointerDown={onPanelPointerDown} data-orderbook={stockKey}>
      <header className="relative flex cursor-grab select-none items-center justify-between gap-3 overflow-hidden border-b border-white/[0.14] bg-gradient-to-b from-[#182330]/95 via-[#101824]/90 to-[#0c121b]/95 px-4 py-2.5 active:cursor-grabbing touch-none backdrop-blur-2xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.22),inset_0_-1px_0_0_rgba(0,0,0,0.4),0_6px_24px_-4px_rgba(0,0,0,0.6)] before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/35 before:to-transparent" onPointerDown={onHeaderPointerDown}>
        <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
          <GripVertical className="h-4 w-4 text-white/30 hover:text-white/60 shrink-0 transition-colors" />
          <StockLogo symbol={symbol} size={32} className="shrink-0 rounded-full border-white/40 drop-shadow-[0_0_8px_rgba(255,255,255,0.75)]" />
          <span className="font-ticker text-xl sm:text-2xl font-extrabold italic bg-gradient-to-br from-white via-cyan-100 to-emerald-200 bg-clip-text text-transparent pr-1 drop-shadow-[0_0_15px_rgba(34,211,238,0.2)] tracking-tight shrink-0 select-none">{symbol}</span>
          {stream.company?.exchange ? <span className="hidden sm:inline-flex rounded-full bg-white/[0.08] border border-white/[0.12] px-2 py-0.5 text-[9.5px] font-bold text-white/70 uppercase tracking-wider shrink-0 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1)]">{stream.company.exchange}</span> : null}
          <div className="flex items-center gap-1.5 shrink-0 ml-1">
            <span className={`font-mono text-lg sm:text-xl font-black tracking-tight rounded px-1 transition-colors drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)] ${color} ${headerPriceFlash === "up" ? "flash-text-up font-black" : headerPriceFlash === "down" ? "flash-text-down font-black" : headerPriceFlash === "ref" ? "flash-text-ref font-black" : ""}`}>{formatPrice(activePrice)}</span>
            {activePrice ? <MarketChangePill value={changePercent} tone={tone} compact decimals={2} /> : null}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a data-orderbook-action href={`/insights?ticker=${symbol}`} target="_blank" rel="noopener noreferrer" aria-label={`Mở phân tích Insight ${symbol} (tab mới)`} title="Mở phân tích Insight trong tab mới" onClick={(event) => event.stopPropagation()} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 font-ticker text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 hover:border-emerald-400/60 hover:text-emerald-200 transition-all shadow-[0_0_10px_rgba(34,201,138,0.2),inset_0_1px_0_rgba(255,255,255,0.15)] group"><Sparkles className="h-3.5 w-3.5 text-emerald-400 group-hover:scale-110 transition-transform" /><span>Insight</span><ExternalLink className="h-3 w-3 text-emerald-400/80 group-hover:text-emerald-300 transition-colors" /></a>
          <button data-orderbook-action data-orderbook-snap type="button" aria-pressed={isSnapped} aria-label={isSnapped ? "Bỏ ghim góc phải dưới" : "Ghim sổ lệnh vào góc phải dưới"} title={isSnapped ? "Khôi phục vị trí" : "Snap ↘: Góc phải dưới"} onClick={(event) => { event.stopPropagation(); toggleSnap() }} className={`rounded p-1 transition-colors ${isSnapped ? "bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30" : "text-white/50 hover:bg-white/[0.08] hover:text-white"}`}><PanelBottom className="h-3.5 w-3.5" /></button>
          <button data-orderbook-action type="button" aria-label={isMaximized ? "Khôi phục cửa sổ" : "Phóng to toàn màn hình"} title={isMaximized ? "Khôi phục kích thước" : "Phóng to"} onClick={(event) => { event.stopPropagation(); setIsMaximized((v) => !v) }} className="rounded p-1 text-white/50 hover:bg-white/[0.08] hover:text-white transition-colors">{isMaximized ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}</button>
          <button data-orderbook-action type="button" aria-label="Đóng sổ lệnh" title="Đóng" onPointerDown={closeOnPointerDown} onClick={closeOnClick} className="rounded p-1 text-white/50 hover:bg-rose-500/20 hover:text-rose-400 transition-colors"><X className="h-4 w-4" /></button>
        </div>
      </header>

      {(stream.latestPtAlert || largeTradeNotice.notice) && (
        <div data-orderbook-alert-stack className="pointer-events-none absolute inset-x-2 top-14 z-50 flex flex-col items-center gap-1.5">
          {stream.latestPtAlert && (
            <OrderbookTradeAlert
              kind="putthrough"
              tone="PUT_THROUGH"
              icon={<Handshake className="size-3.5" />}
              label="Thỏa thuận mới:"
              volume={formatVolume(stream.latestPtAlert.volume)}
              price={formatPrice(stream.latestPtAlert.price)}
              value={formatMarketValue(stream.latestPtAlert.value)}
              onActivate={() => { setActivityTab("putthrough"); stream.setLatestPtAlert(null) }}
              onDismiss={() => stream.setLatestPtAlert(null)}
            />
          )}
          {largeTradeNotice.notice && (
            <OrderbookTradeAlert
              kind="large"
              tone={largeTradeNotice.notice.side}
              icon={largeTradeNotice.notice.isWhale ? <SharkIcon className="size-4" /> : <SmallFishIcon className="size-4" />}
              label={`Lệnh ${largeTradeNotice.notice.side === "BUY" ? "Mua" : largeTradeNotice.notice.side === "SELL" ? "Bán" : "khớp"} ${largeTradeNotice.notice.isWhale ? "Cá mập" : "Cá con"} mới:`}
              volume={formatVolume(largeTradeNotice.notice.volume)}
              price={formatPrice(largeTradeNotice.notice.price)}
              value={formatMarketValue(largeTradeNotice.notice.price * 1000 * largeTradeNotice.notice.volume)}
              onActivate={() => { setActivityTab("trades"); setTradeFilter(largeTradeNotice.notice!.isWhale ? "whale" : "large"); largeTradeNotice.clear() }}
              onDismiss={largeTradeNotice.clear}
            />
          )}
        </div>
      )}

      {!minimized ? (
        <div className="min-h-0 flex-1 overflow-y-auto flex flex-col bg-[#121313]">
          <div className="border-b border-border/80 bg-[#151616] px-3 py-2">
            <div data-orderbook-depth-card className="overflow-hidden rounded-lg border border-border/80 bg-[#121313] p-2 shadow-inner">
              <div data-orderbook-depth-sides className="relative">
                <div className="grid grid-cols-[minmax(0,1fr)_80px_60px_80px_minmax(0,1fr)] gap-x-1 text-xs font-bold text-muted-2 border-b border-border/60 pb-1"><span className="text-left px-2">KL Mua</span><span className="text-right px-1">Giá Mua</span><span aria-hidden="true" /><span className="text-left px-1">Giá Bán</span><span className="text-right px-2">KL Bán</span></div>
                <div className="relative mt-0.5 space-y-0.5 font-mono text-[13px]">
                  {rows.map(({ bid, ask }, rowIndex) => <OrderBookDepthRow key={rowIndex} bid={bid} ask={ask} maxDepthVolume={maxDepthVolume} quote={quote} />)}
                  <div data-orderbook-depth-balance className="pointer-events-none absolute inset-y-0 left-1/2 z-10 w-[60px] -translate-x-1/2 bg-[#121313]">
                    <div
                      data-orderbook-depth-progress
                      role="progressbar"
                      aria-label="Tỷ lệ khối lượng Mua và Bán"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(buyPct)}
                      aria-valuetext={`Mua ${buyPct.toFixed(1)}%, Bán ${sellPct.toFixed(1)}%`}
                      className="absolute inset-y-0 left-1/2 w-1.5 -translate-x-1/2 overflow-hidden rounded-full border border-white/20"
                      style={{ background: `linear-gradient(to bottom, #22c98a 0%, #22c98a ${Math.max(0, buyPct - 1)}%, #ffffff ${buyPct}%, #ff4757 ${Math.min(100, buyPct + 1)}%, #ff4757 100%)` }}
                    />
                    <span data-orderbook-buy-metrics className="absolute left-1/2 top-1/4 z-20 inline-flex -translate-x-1/2 -translate-y-1/2 items-center justify-center whitespace-nowrap rounded-[4px] border border-emerald-400/45 bg-[#102e29]/95 px-0.5 py-[2px] font-sans text-[10px] font-extrabold leading-none tracking-tight tabular-nums text-emerald-200 shadow-sm"><span className="sr-only">Mua </span>{buyPct.toFixed(1)}%</span>
                    <span data-orderbook-sell-metrics className="absolute left-1/2 top-3/4 z-20 inline-flex -translate-x-1/2 -translate-y-1/2 items-center justify-center whitespace-nowrap rounded-[4px] border border-rose-400/45 bg-[#351d24]/95 px-0.5 py-[2px] font-sans text-[10px] font-extrabold leading-none tracking-tight tabular-nums text-rose-200 shadow-sm"><span className="sr-only">Bán </span>{sellPct.toFixed(1)}%</span>
                  </div>
                </div>
              </div>
              {sessionCountdown ? <div data-orderbook-auction-meta className="mt-1.5 flex flex-col items-center justify-center gap-1 border-t border-white/[0.08] pt-1.5"><span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-amber-400/50 bg-amber-500/15 text-amber-300 font-mono font-black text-[11px] shadow-[0_0_12px_rgba(251,191,36,0.3)] animate-pulse"><Clock className="h-3.5 w-3.5 text-amber-400" /><span>{sessionCountdown.type}: {sessionCountdown.label}</span></span><span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-black/20 px-2 py-0.5 font-mono text-[10px]"><span className="text-slate-400">Dự khớp</span><span className={activeAuctionExpected ? getPriceColorClass(activeAuctionExpected.price, quote?.reference, quote?.ceiling, quote?.floor) : "font-bold text-slate-500"}>{activeAuctionExpected ? formatPrice(activeAuctionExpected.price) : "—"}</span><span className="text-slate-600">·</span><span className="text-slate-400">KL dự khớp</span><span className="font-bold text-slate-100">{activeAuctionExpected ? formatVolume(activeAuctionExpected.quantity) : "—"}</span></span></div> : null}

            </div>
          </div>

          <div data-orderbook-activity-layout className="flex min-h-0 flex-1 px-2 py-2">
            <nav data-orderbook-activity-nav aria-label="Loại giao dịch" className="relative z-10 w-[88px] shrink-0 self-stretch rounded-l-xl bg-[#0c1015] py-1 pl-1">
              <div data-orderbook-activity-tabs className="flex flex-col gap-1">
                {([
                  ["trades", BarChart3, "Khớp lệnh"],
                  ["foreign", PieChart, "Khối ngoại"],
                  ["profile", Layers, "Bước giá"],
                  ["putthrough", Handshake, "Thỏa thuận"],
                ] as const).map(([tab, Icon, label]) => (
                  <button
                    key={tab}
                    data-orderbook-activity-tab={tab}
                    type="button"
                    aria-pressed={activityTab === tab}
                    title={label}
                    disabled={!isWsReady}
                    onClick={() => setActivityTab(tab)}
                    className={`relative flex min-h-14 w-full flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-bold leading-tight transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white/80 ${activityTab === tab ? `z-20 -mr-px rounded-l-md rounded-r-none ${ACTIVITY_TAB_STYLES[tab].selected}` : "rounded-md text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"} ${!isWsReady ? "cursor-not-allowed opacity-50 pointer-events-none" : ""}`}
                  >
                    <Icon className={`size-4 shrink-0 ${activityTab === tab ? "" : ACTIVITY_TAB_STYLES[tab].icon}`} />
                    <span className="whitespace-nowrap">{label}</span>
                    {tab === "putthrough" && stream.putThroughDeals.length > 0 ? <span className="absolute right-0.5 top-0.5 rounded-full bg-amber-500/30 px-1 font-mono text-[9px] font-bold leading-4 text-amber-300">{stream.putThroughDeals.length}</span> : null}
                    {activityTab === tab ? <span data-orderbook-selected-seam aria-hidden="true" className="pointer-events-none absolute -right-[2px] inset-y-0 w-[3px] bg-inherit" /> : null}
                  </button>
                ))}
              </div>
            </nav>
            <div data-orderbook-activity-pane className={`@container relative z-0 flex min-w-0 flex-1 flex-col rounded-r-xl border bg-[#0c1015] p-2 ${ACTIVITY_TAB_STYLES[activityTab].border}`}>
            {!isWsReady ? (
              stream.state === "ERROR" ? (
                <div className="flex flex-col items-center justify-center flex-1 rounded-lg border border-down/40 bg-down/5 p-6 text-center text-xs"><AlertCircle className="h-7 w-7 text-down mb-2" /><span className="font-bold text-foreground">Không thể kết nối realtime tập trung</span><span className="text-muted text-[11px] mt-1 mb-3">{stream.error || "Lỗi kết nối tới dịch vụ dữ liệu"}</span><button type="button" onClick={() => setReconnectKey((k) => k + 1)} className="flex items-center gap-1.5 rounded-md bg-panel-2 border border-border px-3 py-1.5 font-bold text-foreground hover:bg-border transition-colors"><RefreshCw className="h-3.5 w-3.5" />Thử lại kết nối</button></div>
              ) : <TapeLoadingSkeleton />
            ) : (
              <>
                {activityTab === "trades" && (
                  <div className="flex flex-col space-y-2.5"><div data-orderbook-trades-grid className={`grid items-start gap-2.5 ${isSnapped ? "grid-cols-[minmax(0,1.18fr)_minmax(0,1fr)]" : "grid-cols-1 @min-[620px]:grid-cols-[1.18fr_1fr]"}`}>
                    <div data-orderbook-trade-card className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0c1015]/90 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.5)]">
                      <div data-orderbook-trade-filters className="grid w-full grid-cols-3 gap-0.5 border-b border-white/[0.08] bg-[#0c1015]/90 p-1">
                        <button type="button" disabled={!isWsReady} aria-pressed={tradeFilter === "all"} title={`Tất cả: ${clusteredTrades.length} lệnh`} onClick={() => setTradeFilter("all")} className={`flex min-w-0 w-full items-center justify-center gap-1 rounded-md border px-1 py-2 text-[10px] sm:text-xs font-bold leading-none ${tradeFilter === "all" ? "bg-white/[0.12] text-white border-white/[0.15]" : "border-transparent text-slate-400"}`}><AllTradesIcon className="size-3 shrink-0" /><span>Tất cả</span><span className="rounded-full bg-white/[0.12] px-1.5 py-0.5 font-mono text-[10px] text-white">{clusteredTrades.length}</span></button>
                        <button type="button" disabled={!isWsReady} aria-pressed={tradeFilter === "large"} title={`Cá con ≥10K: ${largeTradeCount} lệnh`} onClick={() => setTradeFilter("large")} className={`flex min-w-0 w-full items-center justify-center gap-1 rounded-md border px-1 py-2 text-[10px] sm:text-xs font-bold leading-none ${tradeFilter === "large" ? "border-amber-400/40 bg-amber-500/20 text-amber-300" : "border-transparent text-slate-400"}`}><SmallFishIcon className="size-3 shrink-0" /><span>Cá con</span><span className="rounded-full bg-amber-400/25 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">{largeTradeCount}</span></button>
                        <button type="button" disabled={!isWsReady} aria-pressed={tradeFilter === "whale"} title={`Cá mập ${whaleLabel}: ${whaleTradeCount} lệnh`} onClick={() => setTradeFilter("whale")} className={`flex min-w-0 w-full items-center justify-center gap-1 rounded-md border px-1 py-2 text-[10px] sm:text-xs font-bold leading-none ${tradeFilter === "whale" ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-300" : "border-transparent text-slate-400"}`}><SharkIcon className="size-3 shrink-0" /><span>Cá mập</span><span className="rounded-full bg-emerald-400/25 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">{whaleTradeCount}</span></button>
                      </div>
                      <div className="shrink-0 grid grid-cols-[1.25fr_1.1fr_0.75fr] items-center gap-x-2 border-b border-white/[0.08] bg-[#11161d] px-3.5 py-2.5 text-xs font-bold text-slate-400"><span>Thời gian</span><span className="text-right">Khối lượng</span><span className="text-right">Giá</span></div>
                      {visibleTrades.length ? <div className="overflow-y-auto px-3.5 divide-y divide-white/[0.04] max-h-[555px] min-h-[555px]">{visibleTrades.map((trade) => {
                      const isAto = isAtoTradeTime(trade.time), isAtc = isAtcTradeTime(trade.time), isLarge = !isAto && !isAtc && trade.volume >= LARGE_TRADE_MIN_VOLUME, isWhale = !isAto && !isAtc && trade.volume >= whaleThreshold, pill = sidePillMeta(trade.side)
                      const sideColorClass = trade.side === "BUY" ? "text-up" : trade.side === "SELL" ? "text-down" : "text-foreground"
                      const sideBgClass = isAto ? "bg-blue-950/20" : isAtc ? "bg-purple-950/20" : trade.side === "BUY" ? "bg-up/10" : trade.side === "SELL" ? "bg-down/10" : "bg-ref/10"
                      return <div key={trade.id} className={`grid grid-cols-[1.25fr_1.1fr_0.75fr] items-center gap-x-2 py-1.5 font-mono text-xs hover:bg-white/[0.04] transition-colors ${isWhale || isLarge || isAto || isAtc ? `${sideBgClass} font-bold -mx-3.5 px-3.5` : "text-foreground"}`}><div className="flex items-center gap-1.5 min-w-0"><span className="text-slate-400 text-xs font-medium">{timeLabel(trade.time)}</span>{trade.count > 1 ? <span className="rounded bg-white/[0.08] border border-white/[0.1] px-1 py-0.2 text-[10px] text-slate-300 font-mono font-bold shrink-0">x{trade.count}</span> : null}{isAto ? <span className="flex items-center rounded px-1.5 py-0.5 text-[10px] font-black shrink-0 border border-blue-400/50 bg-blue-950/70 text-blue-300">ATO</span> : isAtc ? <span className="flex items-center rounded px-1.5 py-0.5 text-[10px] font-black shrink-0 border border-purple-400/50 bg-purple-950/70 text-purple-300">ATC</span> : null}</div><span className={`text-right font-bold text-sm sm:text-[14px] flex items-center justify-end gap-1.5 ${isWhale || isLarge ? sideColorClass : "text-foreground"}`}><span>{formatVolume(trade.volume)}</span><span className={`rounded px-1.5 py-0.5 text-[10px] font-bold border ${pill.className} leading-none shrink-0`}>{pill.label}</span></span><span className={`text-right font-bold text-sm sm:text-[14px] ${getPriceColorClass(trade.price, quote?.reference, quote?.ceiling, quote?.floor)}`}>{formatPrice(trade.price)}</span></div>
                    })}</div> : <div className="flex min-h-[555px] items-center justify-center px-4 py-8 text-center text-xs text-slate-400">{stream.historyState === "LOADING" ? "Đang tải dữ liệu khớp lệnh..." : tradeFilter !== "all" ? "Không có lệnh thỏa mãn bộ lọc." : "Chờ dữ liệu khớp lệnh mới..."}</div>}
                    </div>
                    <div className="flex min-w-0 flex-col gap-2.5"><ForeignRealtimeCard foreign={stream.foreign} quotePrice={activePrice} foreignNetVolume={foreignNetVolume} foreignNetValue={foreignNetValue} roomPercentage={roomPercentage} latestTradeTime={stream.trades[0]?.time} /><TradeInitiativeAndMarketStatsCard symbol={symbol} tradeStats={tradeStats} quote={quote} spread={spread} /></div>
                  </div></div>
                )}

                {activityTab === "foreign" && <div className="flex flex-col flex-1 space-y-3">
                  <div className="grid grid-cols-2 gap-2.5 @min-[580px]:grid-cols-4">
                    <div className="rounded-lg border border-border/80 bg-[#121313] p-2.5"><div className="text-xs text-muted-2 font-semibold">NN Mua lũy kế</div><div className={`mt-1 font-mono text-sm sm:text-base font-bold text-up transition-colors ${foreignBuyVolFlash === "up" ? "flash-up font-black" : foreignBuyVolFlash === "down" ? "flash-down font-black" : ""}`}>{formatVolume(stream.foreign?.totalBuyVolume)}</div><div className="mt-0.5 text-[11px] text-muted font-mono">{stream.foreign?.totalBuyValue ? formatMarketValue(stream.foreign.totalBuyValue) : stream.foreign?.totalBuyVolume && quote?.price ? formatMarketValue(stream.foreign.totalBuyVolume * quote.price) : "—"}</div></div>
                    <div className="rounded-lg border border-border/80 bg-[#121313] p-2.5"><div className="text-xs text-muted-2 font-semibold">NN Bán lũy kế</div><div className={`mt-1 font-mono text-sm sm:text-base font-bold text-down transition-colors ${foreignSellVolFlash === "up" ? "flash-up font-black" : foreignSellVolFlash === "down" ? "flash-down font-black" : ""}`}>{formatVolume(stream.foreign?.totalSellVolume)}</div><div className="mt-0.5 text-[11px] text-muted font-mono">{stream.foreign?.totalSellValue ? formatMarketValue(stream.foreign.totalSellValue) : stream.foreign?.totalSellVolume && quote?.price ? formatMarketValue(stream.foreign.totalSellVolume * quote.price) : "—"}</div></div>
                    <div className="rounded-lg border border-border/80 bg-[#121313] p-2.5"><div className="text-xs text-muted-2 font-semibold">Mua / Bán Ròng</div><div className={`mt-1 font-mono text-sm sm:text-base font-bold transition-colors ${foreignNetVolume === null ? "text-muted-2" : foreignNetVolume > 0 ? "text-up" : foreignNetVolume < 0 ? "text-down" : "text-ref"} ${foreignNetVolFlash === "up" ? "flash-up font-black" : foreignNetVolFlash === "down" ? "flash-down font-black" : ""}`}>{foreignNetVolume === null ? "—" : `${foreignNetVolume > 0 ? "+" : ""}${formatVolume(foreignNetVolume)}`}</div><div className="mt-0.5 text-[11px] text-muted font-mono">{foreignNetValue !== null ? `${foreignNetValue > 0 ? "+" : ""}${formatMarketValue(foreignNetValue)}` : "—"}</div></div>
                    <div className="rounded-lg border border-border/80 bg-[#121313] p-2.5"><div className="text-xs text-muted-2 font-semibold">Room Ngoại còn lại</div><div className={`mt-1 font-mono text-sm sm:text-base font-bold text-foreground transition-colors ${foreignRoomFlash === "up" ? "flash-up font-black" : foreignRoomFlash === "down" ? "flash-down font-black" : ""}`}>{foreignRoom !== null && foreignRoom !== undefined ? foreignRoom === 0 ? "Hết room (0 cp)" : `${formatCompactVolume(foreignRoom)} cp` : "—"}</div><div className="mt-0.5 text-[11px] text-muted font-mono">{roomPercentage !== null && foreignRoom !== null && foreignRoom !== undefined && foreignRoom > 0 ? `Còn ${roomPercentage.toFixed(1)}% VĐL` : foreignRoom !== null && foreignRoom !== undefined && foreignRoom > 0 ? `${formatVolume(foreignRoom)} cp khả dụng` : foreignRoom === 0 ? "Khối ngoại đã hết room" : "Theo quy định VSD"}</div></div>
                  </div>
                  <ForeignFlowChart timeline={foreignTimeline} currentNetValue={foreignNetValue} currentBuyValue={stream.foreign?.totalBuyValue} currentSellValue={stream.foreign?.totalSellValue} />
                  <div className="text-[11px] text-muted leading-relaxed">* Dữ liệu NĐTNN được tổng hợp trực tiếp từ sở giao dịch & feed DNSE T=f. Khối lượng và giá trị không bị suy diễn từ bảng khớp lệnh thông thường.</div>
                </div>}

                {activityTab === "profile" && <div className="flex flex-col flex-1 bg-[#121313] rounded-lg border border-border/80 p-3 sm:p-4 font-mono text-xs">
                  <div className="grid grid-cols-[60px_1fr_60px] items-center gap-2 border-b border-border/60 pb-2 mb-2 font-sans font-bold text-xs"><div className="flex items-center gap-1"><span className="text-foreground font-bold">Mức giá</span><span className="text-muted text-[10px] font-normal sm:inline hidden">(nghìn đồng)</span></div><div className="text-muted-2 text-center text-[11px] font-normal">Phân bổ khối lượng ({volumeProfile.rows.length} bước giá)</div><span className="text-foreground font-bold text-right">%</span></div>
                  {volumeProfile.rows.length ? <div className="flex-1 overflow-y-auto max-h-[440px] space-y-1.5 pr-1">{volumeProfile.rows.map((row) => {
                    const totalBarWidthPct = (row.totalVol / volumeProfile.maxVol) * 82, rowVolPct = (row.totalVol / volumeProfile.totalSessionVol) * 100, atoSegmentPct = row.totalVol > 0 ? (row.atoVol / row.totalVol) * 100 : 0, buySegmentPct = row.totalVol > 0 ? (row.buyVol / row.totalVol) * 100 : 0, sellSegmentPct = row.totalVol > 0 ? (row.sellVol / row.totalVol) * 100 : 0, atcSegmentPct = row.totalVol > 0 ? (row.atcVol / row.totalVol) * 100 : 0
                    return <div key={row.price} className="grid grid-cols-[60px_1fr_60px] items-center gap-2 py-0.5 group hover:bg-panel-2/40 rounded px-1"><div className={`text-xs sm:text-[13px] ${getPriceColorClass(row.price, quote?.reference, quote?.ceiling, quote?.floor)} shrink-0`}>{formatPrice(row.price)}</div><div className="relative flex items-center min-w-0 h-6"><div className="absolute inset-0 flex justify-between pointer-events-none opacity-10"><div className="border-r border-border/60 h-full w-1/4" /><div className="border-r border-border/60 h-full w-1/4" /><div className="border-r border-border/60 h-full w-1/4" /><div className="h-full w-1/4" /></div><div className="flex h-5 rounded-sm overflow-hidden transition-all duration-300 relative z-10 shrink-0" style={{ width: `${Math.max(totalBarWidthPct, 3)}%` }}>{atoSegmentPct > 0 ? <div className="bg-[#3b4252] h-full" style={{ width: `${atoSegmentPct}%` }} /> : null}{buySegmentPct > 0 ? <div className="bg-up h-full" style={{ width: `${buySegmentPct}%` }} /> : null}{sellSegmentPct > 0 ? <div className="bg-down h-full" style={{ width: `${sellSegmentPct}%` }} /> : null}{atcSegmentPct > 0 ? <div className="bg-amber-400 h-full" style={{ width: `${atcSegmentPct}%` }} /> : null}</div><span className="ml-2 font-bold text-xs sm:text-[13px] text-foreground whitespace-nowrap z-10">{formatVolume(row.totalVol)}</span></div><div className="text-right text-xs sm:text-[13px] font-bold text-muted-2">{rowVolPct < 0.01 ? "<0.01%" : `${rowVolPct.toFixed(rowVolPct >= 10 ? 1 : 2)}%`}</div></div>
                  })}</div> : <div className="flex-1 flex items-center justify-center p-8 text-center text-xs text-muted-2">{stream.historyState === "LOADING" ? "Đang tải dữ liệu bước giá trong phiên..." : "Chưa có đủ dữ liệu khớp lệnh để vẽ phân bổ bước giá."}</div>}
                  <div className="mt-3 pt-2.5 border-t border-border/60 flex flex-wrap items-center justify-between gap-2 text-[11px] font-sans"><div className="flex flex-wrap items-center gap-3 sm:gap-4"><div className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-[#3b4252] inline-block shrink-0" /><span className="font-bold text-foreground">ATO</span><span className="text-muted">({((volumeProfile.sessionAtoVol / volumeProfile.totalSessionVol) * 100).toFixed(1)}%)</span></div><div className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-up inline-block shrink-0" /><span className="font-bold text-foreground">Mua chủ động</span><span className="text-muted">({((volumeProfile.sessionBuyVol / volumeProfile.totalSessionVol) * 100).toFixed(1)}%)</span></div><div className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-down inline-block shrink-0" /><span className="font-bold text-foreground">Bán chủ động</span><span className="text-muted">({((volumeProfile.sessionSellVol / volumeProfile.totalSessionVol) * 100).toFixed(1)}%)</span></div><div className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-amber-400 inline-block shrink-0" /><span className="font-bold text-foreground">ATC</span><span className="text-muted">({((volumeProfile.sessionAtcVol / volumeProfile.totalSessionVol) * 100).toFixed(1)}%)</span></div></div><div className="text-muted text-[11px] font-medium">KL <span className="text-muted-2 font-bold">(CP)</span></div></div>
                </div>}

                {activityTab === "putthrough" && <div className="flex flex-col flex-1"><div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"><span className="text-muted-2 font-medium">Giao dịch thỏa thuận trong ngày:</span><div className="flex items-center gap-3 font-mono text-xs"><span className="text-muted-2">Số lệnh: <b className="text-foreground">{stream.putThroughDeals.length}</b></span><span className="text-muted-2">Tổng KL: <b className="text-foreground">{formatCompactVolume(stream.putThroughDeals.reduce((sum, d) => sum + d.volume, 0))}</b></span><span className="text-muted-2">Tổng GT: <b className="text-up font-bold">{formatMarketValue(stream.putThroughDeals.reduce((sum, d) => sum + d.value, 0))}</b></span></div></div>{stream.putThroughDeals.length > 0 ? <div className="flex-1 rounded-lg border border-border/80 bg-[#121313] overflow-hidden flex flex-col"><div className="grid grid-cols-[80px_1fr_90px_110px_70px] border-b border-border/60 bg-[#171819] px-3 py-1.5 text-xs font-bold text-muted-2"><span>Thời gian</span><span className="text-right">Khối lượng</span><span className="text-right">Giá TT</span><span className="text-right">Tổng GT</span><span className="text-right">Loại</span></div><div className="flex-1 overflow-y-auto max-h-[340px] px-3">{stream.putThroughDeals.map((deal) => <div key={deal.id} className="grid grid-cols-[80px_1fr_90px_110px_70px] items-center border-b border-border/30 py-1 font-mono text-xs last:border-0 hover:bg-panel-2/40"><span className="text-muted-2">{timeLabel(deal.time)}</span><span className="text-right font-bold text-[13px] text-foreground">{formatVolume(deal.volume)}</span><span className={`text-right font-bold text-[13px] ${getPriceColorClass(deal.price, quote?.reference, quote?.ceiling, quote?.floor)}`}>{formatPrice(deal.price)}</span><span className="text-right font-bold text-[13px] text-foreground">{formatMarketValue(deal.value)}</span><div className="flex justify-end"><span className="rounded px-1.5 py-0.5 text-[10px] font-bold border bg-panel-2 text-muted-2 border-border">{deal.type || "PTM"}</span></div></div>)}</div></div> : <div className="rounded-lg border border-border bg-panel-2/30 px-4 py-8 text-center text-xs text-muted-2">{stream.historyState === "LOADING" ? "Đang tải dữ liệu giao dịch thỏa thuận..." : `Chưa có giao dịch thỏa thuận nào cho mã ${symbol} trong phiên hôm nay.`}</div>}</div>}
              </>
            )}
            </div>
          </div>
        </div>
      ) : null}

      {!minimized && !isMaximized && <><div onPointerDown={(e) => startResize(e, "se")} className="absolute bottom-0 right-0 h-6 w-6 cursor-se-resize flex items-end justify-end p-1 z-30 group touch-none select-none rounded-br-2xl" title="Kéo để phóng to / thu nhỏ"><svg width="10" height="10" viewBox="0 0 10 10" className="text-white/25 group-hover:text-emerald-400 group-active:text-emerald-400 transition-colors"><path d="M8.5 1.5 L1.5 8.5 M8.5 5 L5 8.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg></div><div onPointerDown={(e) => startResize(e, "e")} className="absolute top-0 right-0 bottom-6 w-2 cursor-e-resize z-20 hover:bg-emerald-400/20 active:bg-emerald-400/30 transition-colors touch-none select-none" title="Kéo ngang" /><div onPointerDown={(e) => startResize(e, "s")} className="absolute bottom-0 left-0 right-6 h-2 cursor-s-resize z-20 hover:bg-emerald-400/20 active:bg-emerald-400/30 transition-colors touch-none select-none" title="Kéo dọc" /></>}
    </section>
  )
}