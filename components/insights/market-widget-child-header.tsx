import * as React from "react"
import { CardHeader, CardTitle, CardDescription } from "@/components/ui/card"

export function MarketWidgetChildHeader({ title, description, icon: Icon, asOf, quality, actions }: { title: string; description: string; icon: React.ComponentType<{ className?: string }>; asOf?: string; quality?: string; actions?: React.ReactNode }) {
  return (
    <CardHeader className="border-b border-white/[0.08] px-5 py-4">
      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
            <Icon className="size-4.5" />
          </span>
          <div className="min-w-0">
            <CardTitle className="text-base font-bold tracking-tight text-white sm:text-[17px]">{title}</CardTitle>
            <CardDescription className="mt-0.5 text-xs font-normal not-italic leading-snug text-slate-300 sm:text-[13px]">{description}</CardDescription>
            {(asOf || quality) && (
              <span className="mt-0.5 block font-mono text-xs text-slate-400">
                {asOf ? `asOf ${asOf}` : ""}{asOf && quality ? " · " : ""}{quality || ""}
              </span>
            )}
          </div>
        </div>
        {actions ? <div className="w-full sm:w-auto sm:shrink-0">{actions}</div> : null}
      </div>
    </CardHeader>
  )
}
