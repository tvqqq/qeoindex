"use client"

import React, { useCallback, useEffect, useRef, useState } from "react"

import { StockCompanyHeader } from "./stock-company-header"
import { StockNotesPanel } from "./stock-notes-panel"
import { StockTabsPanel } from "./stock-tabs-panel"
import tabRailStyles from "./stock-tabs-panel.module.css"
import { StockWatchlistSidebar } from "./stock-watchlist-sidebar"
import type { StockDetailData } from "./types"
import { TopNav } from "@/components/top-nav"

type NavigationHistoryMode = "push" | "none"

export function StockDetailWorkstation({ data: initialData }: { data: StockDetailData }) {
  const [currentData, setCurrentData] = useState<StockDetailData>(initialData)
  const [activeTicker, setActiveTicker] = useState<string>(initialData.ticker)
  const [pendingTicker, setPendingTicker] = useState<string | null>(null)
  const isTransitioning = pendingTicker !== null

  const cacheRef = useRef<Record<string, StockDetailData>>({
    [initialData.ticker.toUpperCase()]: initialData,
  })
  const inFlightStockDetailRef = useRef(new Map<string, Promise<StockDetailData>>())
  const navigationAbortControllerRef = useRef<AbortController | null>(null)
  const navigationGenerationRef = useRef(0)
  const centerColumnRef = useRef<HTMLElement>(null)

  const getStockDetail = useCallback((ticker: string) => {
    const sym = ticker.trim().toUpperCase()
    const cached = cacheRef.current[sym]
    if (cached) return Promise.resolve(cached)
    const existing = inFlightStockDetailRef.current.get(sym)
    if (existing) return existing

    const request = fetch(`/api/insights/stock-detail?ticker=${encodeURIComponent(sym)}`, {
      headers: { Accept: "application/json" },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Failed to load ${sym}: ${response.statusText}`)
        const json = await response.json()
        if (!json.ok || !json.data) throw new Error(`Stock detail response missing data for ${sym}`)
        const data = json.data as StockDetailData
        cacheRef.current[sym] = data
        return data
      })
      .finally(() => {
        inFlightStockDetailRef.current.delete(sym)
      })

    inFlightStockDetailRef.current.set(sym, request)
    return request
  }, [])

  const handleSelectTicker = useCallback(
    async (ticker: string, options: { history?: NavigationHistoryMode } = {}) => {
      const sym = ticker.trim().toUpperCase()
      if (!sym || sym === activeTicker || sym === pendingTicker) return

      const generation = navigationGenerationRef.current + 1
      navigationGenerationRef.current = generation
      navigationAbortControllerRef.current?.abort()
      const controller = new AbortController()
      navigationAbortControllerRef.current = controller
      setPendingTicker(sym)

      try {
        const targetData = await getStockDetail(sym)
        if (controller.signal.aborted || navigationGenerationRef.current !== generation) return

        setCurrentData(targetData)
        setActiveTicker(sym)
        setPendingTicker(null)

        if ((options.history ?? "push") === "push") {
          window.history.pushState(null, "", `/insights/${sym.toLowerCase()}`)
        }
        document.title = `${sym} — Chi tiết Cổ phiếu — QeoIndex`
        centerColumnRef.current?.scrollTo({ top: 0, behavior: "smooth" })
      } catch (err: unknown) {
        if ((err as Error)?.name !== "AbortError") {
          console.error("Error preparing stock detail navigation:", err)
        }
        if (navigationGenerationRef.current === generation) setPendingTicker(null)
      } finally {
        if (navigationGenerationRef.current === generation) navigationAbortControllerRef.current = null
      }
    },
    [activeTicker, getStockDetail, pendingTicker],
  )

  useEffect(() => {
    const handlePopState = () => {
      const parts = window.location.pathname.split("/").filter(Boolean)
      if (parts[0] === "insights" && parts[1]) {
        const sym = parts[1].toUpperCase()
        if (sym !== activeTicker) void handleSelectTicker(sym, { history: "none" })
      }
    }

    window.addEventListener("popstate", handlePopState)
    return () => window.removeEventListener("popstate", handlePopState)
  }, [activeTicker, handleSelectTicker])

  useEffect(() => () => navigationAbortControllerRef.current?.abort(), [])

  return (
    <div
      data-qeo174-workstation
      className="min-h-screen w-full bg-[radial-gradient(circle_at_50%_-18%,rgba(99,102,241,0.14),transparent_34%),radial-gradient(circle_at_8%_42%,rgba(34,211,238,0.055),transparent_26%),linear-gradient(180deg,#05070a_0%,#03050a_100%)] text-slate-200 lg:h-screen lg:overflow-hidden flex flex-col"
    >
      <TopNav />

      <main className="w-full flex-1 px-2 py-2 sm:px-3 lg:px-4 2xl:px-5 lg:overflow-hidden min-h-0">
        <div className="grid grid-cols-1 gap-2.5 h-full lg:overflow-hidden items-stretch lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_360px]">
          <section
            ref={centerColumnRef}
            aria-busy={isTransitioning}
            className="relative min-w-0 space-y-2.5 lg:h-full lg:overflow-y-auto pr-1 pb-10"
          >
            <StockCompanyHeader data={currentData} />

            <div className={tabRailStyles.cardRailScope}>
              <StockTabsPanel data={currentData} />
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#080d13] overflow-hidden">
              <StockNotesPanel key={currentData.ticker} ticker={currentData.ticker} />
            </div>
          </section>

          <aside className="w-full lg:h-full lg:overflow-hidden">
            <StockWatchlistSidebar
              currentTicker={activeTicker}
              pendingTicker={pendingTicker}
              items={currentData.watchlist}
              onSelectTicker={handleSelectTicker}
              isTransitioning={isTransitioning}
            />
          </aside>
        </div>
      </main>
    </div>
  )
}
