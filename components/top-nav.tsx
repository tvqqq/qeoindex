"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { createPortal } from "react-dom"
import { useCallback, useEffect, useRef, useState } from "react"
import { GitCommit, LayoutDashboard, Sparkles } from "lucide-react"

import { BrandLoadingScreen } from "@/components/brand-loading-screen"
import { BRAND } from "@/modules/shared/brand"

const COMMIT_SHA = process.env.NEXT_PUBLIC_GIT_COMMIT_SHA || ""
const COMMIT_DATE = process.env.NEXT_PUBLIC_GIT_COMMIT_DATE || ""

const TOP_NAVIGATION_LOADING_COPY: Record<string, { page: string; detail: string }> = {
  "/": { page: "Trang chủ", detail: "Chuẩn bị không gian làm việc" },
  "/board": { page: "Bảng điện", detail: "Chuẩn bị dữ liệu thị trường" },
  "/insights": { page: "Insights", detail: "Chuẩn bị phân tích thị trường" },
}

function getTopNavigationLoadingCopy(href: string) {
  const page = TOP_NAVIGATION_LOADING_COPY[href]
  if (page) return { label: `Đang tải ${page.page}`, detail: page.detail }
  return { label: "Đang tải trang", detail: "Chuẩn bị nội dung trang" }
}

function TopNavNavigationLoading({ href }: { href: string }) {
  const copy = getTopNavigationLoadingCopy(href)

  return createPortal(
    <BrandLoadingScreen
      label={copy.label}
      detail={copy.detail}
      className="pointer-events-auto fixed inset-0 z-[100] flex min-h-screen items-center justify-center overflow-hidden bg-[#05080b] text-white"
    />,
    document.body,
  )
}

export function TopNav() {
  const pathname = usePathname()
  const [pendingHref, setPendingHref] = useState<string | null>(null)
  const navigationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const navigationSourcePathRef = useRef<string | null>(null)

  const clearPendingNavigation = useCallback(() => {
    if (navigationTimeoutRef.current !== null) clearTimeout(navigationTimeoutRef.current)
    navigationTimeoutRef.current = null
    navigationSourcePathRef.current = null
    setPendingHref(null)
  }, [])

  const startTopNavNavigation = useCallback((href: string) => {
    if (pathname === href) {
      clearPendingNavigation()
      return
    }

    if (navigationTimeoutRef.current !== null) clearTimeout(navigationTimeoutRef.current)
    navigationSourcePathRef.current = pathname
    setPendingHref(href)
    navigationTimeoutRef.current = setTimeout(clearPendingNavigation, 15_000)
  }, [clearPendingNavigation, pathname])

  const isBoardActive = pathname.startsWith("/board")
  const isInsightsActive = pathname.startsWith("/insights")

  useEffect(() => {
    if (
      pendingHref &&
      navigationSourcePathRef.current !== null &&
      pathname !== navigationSourcePathRef.current
    ) {
      clearPendingNavigation()
    }
  }, [clearPendingNavigation, pathname, pendingHref])

  useEffect(() => {
    window.addEventListener("pageshow", clearPendingNavigation)
    window.addEventListener("popstate", clearPendingNavigation)

    return () => {
      window.removeEventListener("pageshow", clearPendingNavigation)
      window.removeEventListener("popstate", clearPendingNavigation)
      if (navigationTimeoutRef.current !== null) clearTimeout(navigationTimeoutRef.current)
      navigationTimeoutRef.current = null
    }
  }, [clearPendingNavigation])

  return (
    <>
    <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-white/[0.08] bg-[#070a0e]/96 px-4 shadow-[0_4px_30px_-4px_rgba(0,0,0,0.7)]">
      <div className="flex min-w-0 items-center gap-4 xl:gap-7">
        <Link
          href="/"
          prefetch={false}
          onNavigate={() => startTopNavNavigation("/")}
          className="group flex shrink-0 items-center gap-2.5"
          aria-label={BRAND.name}
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/15 via-purple-500/15 to-emerald-500/10 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.22),0_0_14px_rgba(34,201,138,0.22)] transition-colors duration-200 group-hover:border-purple-500/50">
            <img src="/brand/stockos-mark.svg" alt="" className="h-6 w-6 shrink-0" />
          </div>
          <div className="hidden flex-col leading-none sm:flex">
            <span className="flex items-center font-ticker text-lg font-extrabold italic tracking-tight text-white">
              Qeo<span className="bg-gradient-to-r from-emerald-400 via-teal-200 via-cyan-300 to-emerald-400 bg-clip-text text-transparent">Index</span>
            </span>
            <span className="mt-0.5 font-ticker text-[11px] font-medium text-slate-400">{BRAND.slogan}</span>
          </div>
        </Link>

        <nav className="flex min-w-0 items-center gap-1.5 rounded-full border border-white/[0.1] bg-[#080c10]/94 p-1 shadow-[0_0_24px_-4px_rgba(176,124,255,0.16),0_0_24px_-4px_rgba(34,201,138,0.16),inset_0_1px_0_0_rgba(255,255,255,0.08)]">
          <Link
            href="/board"
            prefetch={false}
            onNavigate={() => startTopNavNavigation("/board")}
            className={[
              "group flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors duration-200",
              isBoardActive
                ? "border-emerald-400/50 bg-gradient-to-r from-emerald-500/25 via-purple-500/20 to-emerald-500/25 font-bold text-emerald-300 shadow-[0_0_16px_rgba(176,124,255,0.28),0_0_10px_rgba(34,201,138,0.32),inset_0_1px_0_0_rgba(255,255,255,0.22)]"
                : "border-transparent text-slate-300 hover:border-purple-500/30 hover:bg-gradient-to-r hover:from-emerald-500/10 hover:via-purple-500/10 hover:to-transparent hover:text-white",
            ].join(" ")}
          >
            <LayoutDashboard className={`h-3.5 w-3.5 ${isBoardActive ? "text-emerald-300" : "text-slate-400 group-hover:text-purple-300"}`} />
            <span className={isBoardActive ? "" : "hidden sm:inline"}>Bảng điện</span>
          </Link>

          <Link
            href="/insights"
            prefetch={false}
            onNavigate={() => startTopNavNavigation("/insights")}
            className={[
              "group flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors duration-200",
              isInsightsActive
                ? "border-emerald-400/50 bg-gradient-to-r from-emerald-500/25 via-teal-500/20 to-emerald-500/25 font-bold text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.28),0_0_10px_rgba(20,184,166,0.32),inset_0_1px_0_0_rgba(255,255,255,0.22)]"
                : "border-transparent text-slate-300 hover:border-purple-500/30 hover:bg-gradient-to-r hover:from-emerald-500/10 hover:via-purple-500/10 hover:to-transparent hover:text-white",
            ].join(" ")}
          >
            <Sparkles className={`h-3.5 w-3.5 ${isInsightsActive ? "text-emerald-300" : "text-amber-400 group-hover:text-amber-300"}`} />
            <span>Insights</span>
          </Link>
        </nav>
      </div>

      {COMMIT_SHA ? (
        <div
          className="hidden shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-xs text-slate-200 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1),0_0_12px_rgba(34,201,138,0.16)] lg:flex"
          title={COMMIT_DATE ? `Commit: ${COMMIT_SHA} • ${COMMIT_DATE}` : `Commit: ${COMMIT_SHA}`}
        >
          <GitCommit className="h-3.5 w-3.5 text-emerald-400" />
          <span className="font-semibold tracking-tight text-slate-200">{COMMIT_SHA}</span>
        </div>
      ) : null}
    </header>
    {pendingHref ? <TopNavNavigationLoading href={pendingHref} /> : null}
    </>
  )
}
