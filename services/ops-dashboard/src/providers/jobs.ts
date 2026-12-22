import { unknownProvider, type ProviderSnapshot } from "../health.ts"

export interface JobsHealthData {
  counts: {
    total: number
    healthy: number
    degraded: number
    failing: number
    stale: number
    inProgress: number
    unknown: number
  }
  eod: {
    status: string
    healthReason: string | null
    lastRunId: string | null
    lastStartedAt: string | null
    lastFinishedAt: string | null
    lastDurationMs: number | null
    lastErrorCode: string | null
    lastErrorMessage: string | null
    aiUsage: unknown
  } | null
}

export async function loadJobsSnapshot(): Promise<ProviderSnapshot<JobsHealthData>> {
  const observedAt = new Date().toISOString()
  return unknownProvider<JobsHealthData>(
    "jobs",
    "Legacy EOD pipeline retired in Phase 2 (Supabase pg_cron active)",
    observedAt,
  )
}
