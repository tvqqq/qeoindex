import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { LandingLogin } from "@/components/auth/landing-login"
import { StockDetailWorkstation } from "@/components/stock-detail/stock-detail-workstation"
import { getServerAuthContext } from "@/modules/auth/server"
import { fetchStockDetailData } from "@/modules/research/insights/stock-detail-data"

export const dynamic = "force-dynamic"

const VALID_TICKER_RE = /^[A-Z0-9]{2,12}$/
const RETIRED_INSIGHTS_SLUGS = new Set(["WYCKOFF", "REPORTS", "AI-COUNCIL"])

function parseInsightsTicker(raw: string): string | null {
  const decoded = decodeURIComponent(raw).trim().toUpperCase()
  if (RETIRED_INSIGHTS_SLUGS.has(decoded)) return null
  if (!VALID_TICKER_RE.test(decoded)) return null
  return decoded
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ ticker: string }>
}): Promise<Metadata> {
  const { ticker } = await params
  const decoded = parseInsightsTicker(ticker)
  if (!decoded) return { title: "Không tìm thấy trang — QeoIndex" }

  return {
    title: `${decoded} — Chi tiết Cổ phiếu — QeoIndex`,
    description: `Thông tin chi tiết cổ phiếu ${decoded}: Tổng quan, Thông tin doanh nghiệp, Phân tích TA và TTAI.`,
    alternates: { canonical: `/insights/${decoded.toLowerCase()}` },
  }
}

export default async function InsightsTickerPage({
  params,
}: {
  params: Promise<{ ticker: string }>
}) {
  const { ticker } = await params
  const decoded = parseInsightsTicker(ticker)
  if (!decoded) notFound()

  const auth = await getServerAuthContext()
  if (!auth) return <LandingLogin />

  const stockDetailData = await fetchStockDetailData(decoded, auth.supabase)

  return <StockDetailWorkstation data={stockDetailData} />
}
