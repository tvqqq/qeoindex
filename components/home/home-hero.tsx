import Link from "next/link"
import { BarChart3, TrendingDown, TrendingUp } from "lucide-react"

import {
  HomeStockSearch,
  type HomeStockSearchStock,
} from "@/components/home/home-stock-search"
import type { HomeHeroData } from "@/modules/home/hero-data"

import styles from "./home-hero.module.css"

const VIETNAM_TIME_ZONE = "Asia/Ho_Chi_Minh"

const VIETNAM_WEEKDAY_LABELS: Record<string, string> = {
  Monday: "Thứ 2",
  Tuesday: "Thứ 3",
  Wednesday: "Thứ 4",
  Thursday: "Thứ 5",
  Friday: "Thứ 6",
  Saturday: "Thứ 7",
  Sunday: "Chủ nhật",
}

function formatIndex(value: number | null) {
  if (value == null) return "—"
  return new Intl.NumberFormat("vi-VN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

function formatPercent(value: number | null, withSign = false) {
  if (value == null) return "—"
  const sign = withSign && value > 0 ? "+" : ""
  return `${sign}${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 }).format(value)}%`
}

function formatSessionDate(value: string | null) {
  if (!value) return "snapshot gần nhất"
  const parts = value.split("-")
  if (parts.length !== 3) return value
  return `${parts[2]}/${parts[1]}/${parts[0]}`
}

function formatCurrentVietnamDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: VIETNAM_TIME_ZONE,
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(now)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? ""
  const weekday = VIETNAM_WEEKDAY_LABELS[part("weekday")] ?? part("weekday")
  return `${weekday}, ${part("day")}/${part("month")}/${part("year")}`
}

function formatSnapshotTime(value: string | null) {
  if (!value) return null
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return null
  return new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: VIETNAM_TIME_ZONE,
  }).format(date)
}

function MarketObject({ data }: { data: HomeHeroData["market"] }) {
  const positive = data.changePct != null && data.changePct >= 0
  const ChangeIcon = positive ? TrendingUp : TrendingDown
  const breadthAvailable = data.advances != null && data.declines != null
  const freshTime = formatSnapshotTime(data.snapshotUpdatedAt)

  return (
    <div className={`order-2 flex min-w-0 items-center justify-center lg:order-1 ${styles.marketEnter}`}>
      <div className="w-full max-w-[390px]">
        <div className="mb-4 pl-3 lg:pl-8">
          <div className="text-sm font-black tracking-tight text-white sm:text-base">VNINDEX</div>
          <div className="mt-1 text-xs text-slate-500">
            {freshTime ? `Cập nhật ${freshTime} · khi tải trang` : `Market snapshot · ${formatSessionDate(data.sessionDate)}`}
          </div>
        </div>

        <Link
          href="/insights"
          prefetch={false}
          aria-label="Mở Insights thị trường"
          className="group/market relative mx-auto block w-[78%] max-w-[310px] -rotate-[4deg] rounded-[34px] border border-lime-300/25 bg-[#c9fb59] p-1 shadow-[0_42px_80px_-38px_rgba(163,230,53,0.42)] transition-[transform,box-shadow,border-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-2 hover:rotate-0 hover:scale-[1.025] hover:border-lime-200/50 hover:shadow-[0_54px_92px_-38px_rgba(163,230,53,0.58)] focus-visible:rotate-0 motion-reduce:transform-none motion-reduce:transition-none lg:w-[82%]"
        >
          <div className="relative aspect-[0.78] overflow-hidden rounded-[30px] bg-gradient-to-br from-[#e9ffad] via-[#c7f84d] to-[#8bd20d] p-6 text-[#111317] sm:p-7">
            <div aria-hidden="true" className="absolute -right-16 -top-10 h-48 w-48 rounded-full border border-black/10" />
            <div aria-hidden="true" className="absolute -right-8 top-2 h-36 w-36 rounded-full border border-black/10" />
            <div aria-hidden="true" className="absolute bottom-20 left-[-18%] h-px w-[140%] -rotate-[12deg] bg-black/10" />
            <div aria-hidden="true" className="absolute bottom-28 left-[-18%] h-px w-[140%] rotate-[8deg] bg-black/10" />

            <div className="relative flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#111317] text-[#c9fb59]">
                <BarChart3 className="h-5 w-5" strokeWidth={2.4} />
              </div>
              <span className="text-[10px] font-black uppercase tracking-[0.18em] text-black/45">QEO Market</span>
            </div>

            <div className="relative mt-12">
              <div className="text-xs font-bold uppercase tracking-[0.16em] text-black/45">Chỉ số</div>
              <div className="mt-2 text-4xl font-black tracking-[-0.045em] sm:text-5xl">{formatIndex(data.vnindexValue)}</div>
              <div className="mt-3 flex items-center gap-2 text-sm font-bold text-black/65">
                <ChangeIcon className="h-4 w-4" />
                <span>{formatPercent(data.changePct, true)}</span>
              </div>
            </div>

            <div className="absolute bottom-6 left-6 right-6 rounded-2xl border border-black/10 bg-black/[0.08] px-4 py-3 sm:bottom-7 sm:left-7 sm:right-7">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[10px] font-black uppercase tracking-[0.14em] text-black/45">Độ rộng</span>
                <span className="text-xs font-black">
                  {breadthAvailable ? `${data.advances} tăng · ${data.declines} giảm` : "Chưa có dữ liệu"}
                </span>
              </div>
            </div>
          </div>

          <div className={`${styles.badgeEnter} absolute -right-8 top-[18%] rounded-2xl border border-white/10 bg-[#202328] px-4 py-3 text-left shadow-[0_18px_38px_-16px_rgba(0,0,0,0.9)] transition-transform duration-500 group-hover/market:translate-x-1 motion-reduce:transform-none motion-reduce:transition-none`}>
            <div className={positive ? "text-base font-black text-emerald-300" : "text-base font-black text-rose-300"}>
              {formatPercent(data.changePct, true)}
            </div>
            <div className="mt-0.5 text-[9px] font-black uppercase tracking-[0.13em] text-slate-500">
              {freshTime ? "Lúc refresh" : "Phiên gần nhất"}
            </div>
          </div>

          <div className={`${styles.badgeEnter} absolute -bottom-5 -left-10 max-w-[190px] rounded-2xl border border-white/10 bg-[#202328] px-4 py-3 shadow-[0_18px_38px_-16px_rgba(0,0,0,0.9)] transition-transform duration-500 group-hover/market:-translate-x-1 motion-reduce:transform-none motion-reduce:transition-none`}>
            <div className="text-[9px] font-black uppercase tracking-[0.13em] text-slate-500">Dẫn dắt 1D</div>
            <div className="mt-1 truncate text-xs font-bold text-white">{data.leadingSector ?? "Chưa xác định"}</div>
          </div>
        </Link>
      </div>
    </div>
  )
}

function CenterNarrative({ data, stocks }: { data: HomeHeroData; stocks: readonly HomeStockSearchStock[] }) {
  return (
    <div className={`order-1 flex min-w-0 flex-col items-center justify-center px-1 text-center lg:order-2 lg:items-start lg:text-left ${styles.centerEnter}`}>
      <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.035] px-3 py-1.5 text-[10px] font-black tracking-[0.13em] text-slate-400">
        <span className="h-1.5 w-1.5 rounded-full bg-[#d5ff63]" aria-hidden="true" />
        QeoIndex Pulse · {formatCurrentVietnamDate()}
      </div>

      <h1 id="home-market-pulse-title" className="mt-6 max-w-[720px] text-[clamp(2.5rem,5vw,4.75rem)] font-black leading-[0.95] tracking-[-0.06em] text-white">
        {data.headline.split("\n").map((line) => (
          <span key={line} className="block">{line}</span>
        ))}
      </h1>

      <div className="mt-5 text-sm font-bold text-slate-500">
        Market board realtime <span className="mx-1.5 text-[#d5ff63]">×</span> Insights thị trường
      </div>

      <div className="mt-9 w-full max-w-xl">
        <h2 className="text-xl font-black tracking-[-0.03em] text-white sm:text-2xl">Tra cứu nhanh cổ phiếu</h2>
        <HomeStockSearch stocks={stocks} />
      </div>

      <noscript>
        <nav aria-label="Lối tắt khi JavaScript bị tắt" className="hidden">
          <Link href="/board" prefetch={false}>Bảng điện</Link>
          <Link href="/insights" prefetch={false}>Insights thị trường</Link>
        </nav>
      </noscript>
    </div>
  )
}

export function HomeHero({ data, stocks }: { data: HomeHeroData; stocks: readonly HomeStockSearchStock[] }) {
  return (
    <section
      aria-labelledby="home-market-pulse-title"
      className={`${styles.heroShell} relative border-b border-white/[0.055] py-10 sm:py-14 lg:min-h-[540px] lg:py-16`}
    >
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-10">
        <MarketObject data={data.market} />
        <CenterNarrative data={data} stocks={stocks} />
      </div>
    </section>
  )
}
