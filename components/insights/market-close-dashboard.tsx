import * as React from "react"
import { Activity, BarChart3, CircleDollarSign, CircleDot, Gauge, LineChart } from "lucide-react"

import {
  IndexBreadthChart, IndexImpactChart, IndexPerformanceChart, InstitutionalFlowChart,
} from "@/components/insights/market-close-charts"
import { BreadthDivergenceBadge, MaBreadthChart } from "@/components/insights/market-breadth-divergence-chart"
import { VnindexContributionBadge, VnindexContributorsView } from "@/components/insights/vnindex-contributors-view"
import { LeadershipConcentrationView } from "@/components/insights/leadership-concentration-view"
import { DistributionDayTimeline } from "@/components/insights/distribution-day-timeline"
import { Vn30FuturesBasisPulse } from "@/components/insights/vn30-futures-basis-pulse"
import { CompactMacroPulse } from "@/components/insights/compact-macro-pulse"
import { MarketBubbles, type MarketBubbleStock } from "@/components/insights/market-bubbles"
import { SectorMapPanel } from "@/components/insights/sector-map-panel"
import { MarketHealthView, MarketSentimentCard, MarketSentimentHistoryCard } from "@/components/insights/market-health-view"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { MarketCloseDashboardData } from "@/modules/research/market-insight/data"
import type { FuturesBasisPulse } from "@/modules/research/market-insight/futures-basis-pulse"
import type { CompactMacroPulseData } from "@/modules/research/market-insight/macro-pulse"
import type { InsightsRatingRow } from "@/modules/research/insights/data"
import { cn } from "@/modules/shared/ui/cn"
import { buildMarketSessionChanges, type MarketSessionChanges } from "@/modules/research/market-insight/session-changes"
import { buildLiquidityContext, type LiquidityContext } from "@/modules/research/market-insight/liquidity-context"
import { buildBreadthDivergenceContext } from "@/modules/research/market-insight/breadth-divergence"
import { buildVnindexContributorsContext } from "@/modules/research/market-insight/vnindex-contributors"
import { buildLeadershipConcentrationContext } from "@/modules/research/market-insight/leadership-concentration"
import { buildInstitutionalFlowPersistence } from "@/modules/research/market-insight/institutional-flow-persistence"
import { buildDistributionDayTimeline } from "@/modules/research/market-insight/distribution-day-timeline"
import { MarketWidgetChildHeader } from "@/components/insights/market-widget-child-header"

export type { MarketBubbleStock }

type MarketCloseDashboardWithContext = MarketCloseDashboardData & {
  futuresBasisPulse?: FuturesBasisPulse | null
  macroPulse?: CompactMacroPulseData | null
}

interface MarketCloseDashboardProps {
  data: MarketCloseDashboardWithContext | null
  ratings?: InsightsRatingRow[]
  bubbleStocks?: MarketBubbleStock[]
  bubbleAsOfDate?: string | null
  onOpenStockDetail?: (ticker: string) => void
}

type PulseTone = "up" | "down" | "warning"

function formatNumber(value: number | null | undefined, decimals = 2) {
  if (value == null || !Number.isFinite(value)) return "—"
  return new Intl.NumberFormat("vi-VN", { maximumFractionDigits: decimals }).format(value)
}

function formatSigned(value: number | null | undefined, decimals = 2, suffix = "") {
  if (value == null || !Number.isFinite(value)) return "—"
  return `${value > 0 ? "+" : ""}${formatNumber(value, decimals)}${suffix}`
}

function getDistributionDayGuidance(value: number | null | undefined): { message: string; tone?: PulseTone } {
  if (value == null || !Number.isFinite(value)) return { message: "Chưa có dữ liệu" }

  const days = Math.max(0, Math.trunc(value))
  if (days <= 2) return { message: "Chưa cần hành động", tone: "up" }
  if (days === 3) return { message: "Bắt đầu quan sát kỹ hơn", tone: "warning" }
  if (days === 4) return { message: "Tìm kiếm tín hiệu bán", tone: "down" }
  return { message: "Ưu tiên phòng thủ", tone: "down" }
}

const surface = "rounded-2xl border border-white/[0.09] bg-[#0a1420] shadow-[0_12px_36px_-24px_rgba(0,0,0,0.8)]"

export function MarketCloseDashboard({ data, ratings = [], bubbleStocks = [], bubbleAsOfDate = null, onOpenStockDetail }: MarketCloseDashboardProps) {
  if (!data) return (
    <Card className={cn(surface, "py-12 text-center")}><CardContent className="space-y-3"><Activity className="mx-auto size-10 text-slate-400" /><CardTitle className="font-sans text-xl font-bold text-white">Chưa có dữ liệu phiên đóng cửa</CardTitle><CardDescription className="text-sm not-italic text-slate-300">Snapshot sau phiên được cập nhật tự động sau 15:15 vào ngày giao dịch.</CardDescription></CardContent></Card>
  )

  const { sectors, sectorHistory = [], history } = data

  return (
    <div className="space-y-10" data-stock-analytics-dashboard data-liquid-glass-dashboard>
      <style data-market-heading-typography>{`
        [data-market-sector-workspace] p.font-mono + h3,
        #top-stocks-title {
          font-size: 1.25rem;
          line-height: 1.75rem;
          font-weight: 800;
          letter-spacing: -0.025em;
          font-family: var(--font-sans);
        }

        [data-market-sector-workspace] p.font-mono + h3 + p,
        #top-stocks-title + p {
          color: #cbd5e1;
          font-size: 0.875rem;
          line-height: 1.375rem;
          font-style: normal;
        }

        [data-market-sector-workspace] .text-slate-400,
        #top-stocks .text-slate-400 {
          color: #cbd5e1;
        }

        [data-market-sector-workspace] .text-slate-500,
        [data-market-sector-workspace] .text-slate-600,
        #top-stocks .text-slate-500,
        #top-stocks .text-slate-600 {
          color: #94a3b8;
        }

        @media (min-width: 640px) {
          [data-market-sector-workspace] p.font-mono + h3,
          #top-stocks-title {
            font-size: 1.5rem;
            line-height: 2rem;
          }
        }
      `}</style>

      {/* 1. Market Bubbles Section (canonical Top Stocks universe, tối đa 200 mã) */}
      <section aria-labelledby="market-overview-title" aria-label="Top Stocks canonical" className="space-y-3">
        <Card className={cn(surface, "overflow-hidden py-0")}>
          <CardHeader className="flex flex-row items-center border-b border-white/[0.08] bg-[#08101a] px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3.5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
                <CircleDot className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-teal-300">
                  Market bubbles
                </p>
                <h2 id="market-overview-title" className="mt-0.5 font-sans text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                  Bubbles · Bản đồ giao dịch thị trường
                </h2>
              </div>
            </div>
          </CardHeader>
          <CardContent className="min-h-[650px] p-5 sm:p-6">
            <div data-market-index-strip className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {data.indexes.map((item) => <IndexTile key={item.indexCode} item={item} />)}
            </div>
            <MarketBubbles
              stocks={bubbleStocks}
              onOpenStockDetail={onOpenStockDetail}
              defaultPeriod="1D"
              asOfDate={bubbleAsOfDate}
            />
          </CardContent>
        </Card>
      </section>

      {/* 2. Market Intelligence Panel */}
      <MarketIntelligencePanel data={data} />

      {/* 3. Sector Map Section */}
      <section aria-labelledby="market-sectors-title" className="space-y-4 border-t border-white/[0.06] pt-8">
        <h2 id="market-sectors-title" className="sr-only">Ngành & dòng tiền</h2>
        <div data-market-sector-workspace>
          <SectorMapPanel
            sectors={sectors}
            ratings={ratings}
            sectorHistory={sectorHistory}
            marketHistory={history}
            onOpenStockDetail={onOpenStockDetail}
          />
        </div>
      </section>
    </div>
  )
}

function MarketIntelligencePanel({ data }: { data: MarketCloseDashboardWithContext }) {
  const { dailySummary, indexes, history, marketRegime } = data
  const distributionGuidance = getDistributionDayGuidance(dailySummary.distributionCount)
  const sessionChanges = buildMarketSessionChanges(data)
  const liquidityContext = buildLiquidityContext({
    sessionDate: data.sessionDate,
    currentValue: dailySummary.totalTradedValue,
    history,
  })
  const breadthDivergence = buildBreadthDivergenceContext({
    sessionDate: data.sessionDate,
    history,
  })
  const vnindex = indexes.find((item) => item.indexCode === "VNINDEX")
  const vnindexContributors = buildVnindexContributorsContext({
    vnindexChange: vnindex?.change ?? null,
    leaders: data.leaders,
  })
  const leadershipConcentration = buildLeadershipConcentrationContext({
    vnindexTradedValueMillion: vnindex?.tradedValue ?? null,
    candidates: data.leadershipLiquidity ?? [],
  })
  const flowPersistence = buildInstitutionalFlowPersistence({
    sessionDate: data.sessionDate,
    history,
  })
  const distributionTimeline = buildDistributionDayTimeline({
    sessionDate: data.sessionDate,
    currentDistributionCount: dailySummary.distributionCount,
    currentDistributionWindow: dailySummary.distributionWindow,
    history,
  })

  return (
    <section aria-labelledby="market-intelligence-title" data-market-intelligence-panel>
      <Card className={cn(surface, "overflow-hidden py-0")}>
        <div className="flex items-center border-b border-white/[0.08] bg-[#08101a] px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-emerald-400/20 bg-emerald-400/10 text-emerald-300">
              <Activity className="size-5" />
            </span>
            <div>
              <span id="market-intelligence-title" className="block font-sans text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                Nhịp đập thị trường & Sức khoẻ thị trường
              </span>
              <span className="mt-0.5 block font-sans text-sm not-italic leading-relaxed text-slate-300">
                Chỉ báo sức khỏe, định giá, thanh khoản & bối cảnh thị trường
              </span>
            </div>
          </div>
        </div>
        <CardContent className="space-y-4 p-5 sm:p-6">
          <div data-market-session-changes><MarketSessionChangesStrip changes={sessionChanges} liquidityContext={liquidityContext} /></div>
          <Vn30FuturesBasisPulse pulse={data.futuresBasisPulse ?? null} />
          <CompactMacroPulse pulse={data.macroPulse ?? null} />

          <div data-market-intelligence-overview-row className="grid gap-4 pt-1 xl:grid-cols-3 xl:items-stretch">
            <div data-market-summary-column className="flex h-full items-center rounded-2xl border border-white/[0.09] bg-[#0d1926] p-4 sm:p-5">
              <div className="flex w-full flex-col gap-4 sm:flex-row sm:items-center">
                <div className="flex size-24 shrink-0 items-center justify-center self-center rounded-full border-2 border-amber-300/25 bg-amber-300/[0.07] sm:size-26">
                  <strong className="px-2 text-center font-sans text-xs font-black uppercase leading-tight text-amber-300 sm:text-sm">{marketRegime || "Chưa xác định"}</strong>
                </div>
                <div data-market-summary-stats className="grid min-w-0 flex-1 auto-rows-fr grid-cols-2 gap-2.5">
                  <PulseStat label="Tâm lý" value={`${formatNumber(dailySummary.sentimentScore, 0)} · ${dailySummary.sentimentLabel || "—"}`} numeric />
                  <PulseStat label="Rủi ro" value={formatNumber(dailySummary.riskScore, 2)} tone={(dailySummary.riskScore ?? 0) >= 0.7 ? "down" : "up"} numeric />
                  <PulseStat label="Ngày phân phối" value={`${dailySummary.distributionCount ?? "—"} ngày`} tone={distributionGuidance.tone} numeric />
                  <PulseStat label="Hành động" value={distributionGuidance.message} tone={distributionGuidance.tone} />
                </div>
              </div>
            </div>

            <div data-market-sentiment-column className="h-full [&>*]:h-full">
              <MarketSentimentCard data={data} />
            </div>

            <div data-market-sentiment-history-column className="h-full [&>*]:h-full">
              <MarketSentimentHistoryCard data={data}/>
            </div>
          </div>

          <div data-market-health-embedded className="border-t border-white/[0.08] pt-5">
            <MarketHealthView data={data} history={history} />
            <DistributionDayTimeline context={distributionTimeline}/>
          </div>

          <div data-vnindex-contributors aria-label="Đóng góp VNINDEX · Top 5 / Top 10" className="pt-1">
            <ChartPanel
              icon={BarChart3}
              title="Đóng góp VNINDEX"
              description="Ước tính từ vốn hóa & biến động giá KFSP · top mã kéo tăng/giảm"
              actions={<VnindexContributionBadge context={vnindexContributors} />}
            >
              <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(340px,0.65fr)]">
                <div className="min-w-0">
                  <IndexImpactChart leaders={[...vnindexContributors.pullers.slice(0, 5), ...vnindexContributors.draggers.slice(0, 5)]} />
                </div>
                <div className="space-y-3">
                  <VnindexContributorsView context={vnindexContributors} />
                  <LeadershipConcentrationView context={leadershipConcentration} />
                </div>
              </div>
            </ChartPanel>
          </div>

          <div id="market-charts-title" className="pt-1">
            <h3 className="sr-only">Nội lực thị trường & Phân tích chuyên sâu</h3>
          </div>
          <div className="grid gap-4 lg:grid-cols-2" data-market-close-chart-grid>
            <ChartPanel icon={LineChart} title="Hiệu suất chỉ số" description="Biến động và giá trị giao dịch"><IndexPerformanceChart indexes={indexes} /></ChartPanel>
            <ChartPanel icon={BarChart3} title="Độ rộng thị trường" description="Mã tăng, đứng giá và giảm"><IndexBreadthChart indexes={indexes} /></ChartPanel>
            <ChartPanel
              icon={Gauge}
              title="Sức khỏe xu hướng"
              description="VNINDEX so với độ rộng MA"
              actions={<BreadthDivergenceBadge state={breadthDivergence.state} />}
            >
              <MaBreadthChart daily={dailySummary} context={breadthDivergence} />
            </ChartPanel>
            <ChartPanel icon={CircleDollarSign} title="Dòng tiền tổ chức" description="Persistence dòng tiền · Today / 5D / 20D"><InstitutionalFlowChart context={flowPersistence} /></ChartPanel>
          </div>
        </CardContent>
      </Card>
    </section>
  )
}


function MarketSessionChangesStrip({ changes, liquidityContext }: { changes: MarketSessionChanges; liquidityContext: LiquidityContext }) {
  const reversalLabel = changes.foreignFlowReversal === "to_outflow"
    ? "Khối ngoại đảo sang bán ròng"
    : changes.foreignFlowReversal === "to_inflow"
      ? "Khối ngoại đảo sang mua ròng"
      : null

  return (
    <div className="rounded-xl border border-white/[0.09] bg-[#0d1926] p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-cyan-300">Session change</p>
          <h3 className="mt-1 text-base font-bold tracking-tight text-white sm:text-[17px]">Thay đổi so với phiên trước</h3>
          <p className="mt-0.5 text-xs text-slate-300">
            {changes.previousSessionDate ? `So với snapshot ${changes.previousSessionDate}` : "Chưa đủ dữ liệu phiên trước"}
          </p>
        </div>
        {reversalLabel ? (
          <span className="rounded-full border border-amber-300/25 bg-amber-300/10 px-3 py-1 text-xs font-bold text-amber-200">
            {reversalLabel}
          </span>
        ) : null}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 2xl:grid-cols-6">
        <SessionChangeMetric
          label="Tâm lý"
          value={formatNumber(changes.sentiment.current, 0)}
          detail={formatSessionDelta(changes.sentiment.delta, 0, " điểm")}
        />
        <SessionChangeMetric
          label="Rủi ro"
          value={formatNumber(changes.risk.current, 2)}
          detail={formatSessionDelta(changes.risk.delta, 2)}
          tone={changes.risk.delta == null ? undefined : changes.risk.delta > 0 ? "down" : changes.risk.delta < 0 ? "up" : undefined}
        />
        <SessionChangeMetric
          label="MA20"
          value={changes.ma20Breadth.current == null ? "—" : `${formatNumber(changes.ma20Breadth.current, 1)}%`}
          detail={formatSessionDelta(changes.ma20Breadth.delta, 1, " điểm %")}
          tone={deltaTone(changes.ma20Breadth.delta)}
        />
        <SessionChangeMetric
          label="MA50"
          value={changes.ma50Breadth.current == null ? "—" : `${formatNumber(changes.ma50Breadth.current, 1)}%`}
          detail={formatSessionDelta(changes.ma50Breadth.delta, 1, " điểm %")}
          tone={deltaTone(changes.ma50Breadth.delta)}
        />
        <LiquidityContextMetric liquidityContext={liquidityContext} />
        <SessionChangeMetric
          label="Chế độ thị trường"
          value={changes.regime.current || "—"}
          detail={changes.regime.changed && changes.regime.previous
            ? `${changes.regime.previous} → ${changes.regime.current}`
            : changes.regime.previous ? "Không đổi" : "Chưa đủ dữ liệu"}
          tone={changes.regime.changed ? "warning" : undefined}
        />
      </div>
    </div>
  )
}

function LiquidityContextMetric({ liquidityContext }: { liquidityContext: LiquidityContext }) {
  const hasMinimumHistory = liquidityContext.current != null && liquidityContext.historyCount >= 20
  const stateLabel = liquidityContext.state === "confirmed"
    ? "Xác nhận"
    : liquidityContext.state === "weak"
      ? "Yếu"
      : hasMinimumHistory
        ? "Trung tính"
        : "Chưa đủ dữ liệu"
  const stateTone = liquidityContext.state === "confirmed" ? "up" : liquidityContext.state === "weak" ? "down" : undefined

  return (
    <div data-market-liquidity-context className="min-w-0 rounded-xl border border-white/[0.08] bg-[#112031] px-3.5 py-3">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="text-xs font-semibold text-slate-300">Thanh khoản</span>
        <span className={cn(
          "shrink-0 rounded-full border border-white/10 px-2 py-0.5 text-[11px] font-bold text-slate-300",
          stateTone === "up" && "border-emerald-300/25 bg-emerald-300/10 text-emerald-300",
          stateTone === "down" && "border-rose-300/25 bg-rose-300/10 text-rose-300",
        )}>Tín hiệu · {stateLabel}</span>
      </div>
      <strong className="mt-1.5 block truncate font-mono text-lg font-extrabold tabular-nums tracking-tight text-white sm:text-xl">{formatNumber(liquidityContext.current, 0)}</strong>
      <span className="mt-1 block text-xs leading-snug text-slate-300 tabular-nums">
        {liquidityContext.vsMa20Pct == null ? "MA20 thanh khoản: chưa đủ dữ liệu" : `${formatSigned(liquidityContext.vsMa20Pct, 1, "%")} vs MA20 thanh khoản`}
      </span>
      <span className="mt-0.5 block text-xs leading-snug text-slate-400 tabular-nums">
        {liquidityContext.percentile60 == null
          ? `Percentile 60 phiên: chưa đủ (${liquidityContext.historyCount}/20)`
          : `Percentile 60 phiên: P${formatNumber(liquidityContext.percentile60, 0)}`}
      </span>
    </div>
  )
}

function formatSessionDelta(delta: number | null, decimals: number, suffix = "") {
  return delta == null ? "Chưa đủ dữ liệu" : `${formatSigned(delta, decimals, suffix)} vs phiên trước`
}

function deltaTone(delta: number | null | undefined): PulseTone | undefined {
  if (delta == null || delta === 0) return undefined
  return delta > 0 ? "up" : "down"
}

function SessionChangeMetric({
  label,
  value,
  detail,
  tone,
}: {
  label: string
  value: string
  detail: string
  tone?: PulseTone
}) {
  return (
    <div className="min-w-0 rounded-xl border border-white/[0.08] bg-[#112031] px-3.5 py-3">
      <span className="block text-xs font-semibold text-slate-300">{label}</span>
      <strong className="mt-1.5 block truncate font-mono text-lg font-extrabold tabular-nums tracking-tight text-white sm:text-xl">{value}</strong>
      <span className={cn(
        "mt-1 block text-xs leading-snug text-slate-300/90 tabular-nums",
        tone === "up" && "text-emerald-300",
        tone === "warning" && "text-amber-300",
        tone === "down" && "text-rose-300",
      )}>{detail}</span>
    </div>
  )
}

function PulseStat({ label, value, tone, numeric }: { label: string; value: string; tone?: PulseTone; numeric?: boolean }) {
  return (
    <div className="flex h-full min-h-[88px] flex-col justify-between rounded-xl border border-white/[0.08] bg-[#112031] px-3.5 py-3">
      <span className="text-xs font-medium text-slate-300">{label}</span>
      <strong className={cn(
        "mt-1.5 block tracking-tight text-white",
        numeric ? "font-mono text-lg font-extrabold leading-tight tabular-nums sm:text-xl" : "text-sm font-bold leading-snug sm:text-[15px]",
        tone === "up" && "text-emerald-300",
        tone === "warning" && "text-amber-300",
        tone === "down" && "text-rose-300",
      )}>{value}</strong>
    </div>
  )
}

function IndexTile({ item }: { item: MarketCloseDashboardData["indexes"][number] }) {
  const positive = (item.changePct ?? 0) >= 0
  const total = Math.max(1, item.advances + item.unchanged + item.declines)
  return (
    <Card className={cn(surface, "overflow-hidden border border-white/[0.12] bg-[#0c1826] py-0 transition-colors hover:border-cyan-300/35")}>
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="font-mono text-xs font-black text-slate-200">{item.indexCode}</span>
            <span className="ml-2 text-xs text-slate-400">{item.indexCode === "VNINDEX" ? "HOSE" : item.indexCode === "VN30" ? "Rổ vốn hóa lớn" : item.indexCode}</span>
          </div>
          <span className={cn(
            "shrink-0 rounded-md border px-2 py-0.5 font-mono text-xs font-bold tabular-nums sm:text-[13px]",
            positive
              ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-300"
              : "border-rose-400/25 bg-rose-400/10 text-rose-300",
          )}>
            {formatSigned(item.changePct, 2, "%")}
          </span>
        </div>
        <strong className="mt-2.5 block font-mono text-2xl font-extrabold leading-none tabular-nums tracking-tight text-white sm:text-[28px]">
          {formatNumber(item.value)}
        </strong>
        <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-slate-800/80">
          <span className="bg-emerald-400" style={{ width: `${item.advances / total * 100}%` }} />
          <span className="bg-amber-300/80" style={{ width: `${item.unchanged / total * 100}%` }} />
          <span className="bg-rose-400" style={{ width: `${item.declines / total * 100}%` }} />
        </div>
        <div className="mt-2 flex items-center justify-between gap-2 font-mono text-xs font-semibold tabular-nums">
          <div className="flex items-center gap-2.5">
            <span className="text-emerald-300">▲ {item.advances}</span>
            <span className="text-amber-300">■ {item.unchanged}</span>
            <span className="text-rose-300">▼ {item.declines}</span>
          </div>
          {item.tradedValue != null && item.tradedValue > 0 ? (
            <span className="truncate text-slate-300">
              <strong className="font-bold text-white">{formatNumber(item.tradedValue / 1000, 1)}</strong> tỷ
            </span>
          ) : null}
        </div>
      </CardContent>
    </Card>
  )
}

function ChartPanel({
  icon,
  title,
  description,
  actions,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  description: string
  actions?: React.ReactNode
  children: React.ReactNode
}) {
  return <Card className={cn(surface, "py-0")}><MarketWidgetChildHeader icon={icon} title={title} description={description} actions={actions} /><CardContent className="p-4">{children}</CardContent></Card>
}
