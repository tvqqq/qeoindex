# QeoIndex engineering handover (Phase 2)

Last updated: 2026-12-22 (ICT).

## Production architecture

- **Frontend:** Next.js 16 hosted on **Netlify** (`@netlify/plugin-nextjs`, Node 24, `netlify.toml`). All Vercel and GCP/Firebase App Hosting configs are retired.
- **Backend:** **100% Supabase** (`glwhhrmejlonhyorvtzm`, Singapore) — Postgres, Auth, Storage (`stock-logo`), Edge Functions, and `pg_cron` scheduling.
- **Caching:** Bounded in-memory TTL + tag cache (`modules/shared/cache/ui-data-cache.ts`). Upstash Redis and Vercel Runtime Cache are retired.
- **Realtime WS (Hybrid):** `services/market-realtime-worker` (Go) runs on VPS **`qeo-onidel`**:
  - Maintains 1 centralized set of DNSE upstream WebSockets (up to 6 sockets for Top 200 universe).
  - Writes recovery checkpoints to Supabase `market_realtime_bus` (~1 Hz).
  - Serves the authenticated browser WebSocket relay at `wss://realtime.qeoqeo.com/ws`.
  - `qeo-eod.timer` / `qeo-eod.service` are disabled on `qeo-onidel`; `pg_cron` owns all scheduled backend jobs.

## Kept product surfaces

- `/` — Streamlined Home with VNINDEX pulse, stock quick-finder, and 2 workspace cards (`Bảng điện`, `Insights thị trường`).
- `/board` — Full Market Board: `Bảng điện` (6-sector grid, Top movers, mini sparklines), `Bảng ngành` (draggable rail, VN30, watchlist, prior-session volume bar from `stock_orderbook_snapshots.previous_session_volume`), 4-card `MarketContextStrip`, `Filter CP`, `Orderbook` popup. (`Chart 1m` tab removed.)
- `/insights` — Market Close dashboard (including Market AI Conclusion), Qeo Rating / Ranking table, Sector Map, Market Bubbles, TTAI Dashboard, Metric Guide.
- `/insights/[ticker]` — Header + 4 data tabs (`Tổng quan`, `Thông tin doanh nghiệp`, `Phân tích TA`, `TTAI`) + Stock Notes + Watchlist sidebar. (TradingView/OHLCV chart, Wyckoff, AI Council, Portfolio removed.)

## Database cleanup migration

`supabase/migrations/20261222160000_phase2_platform_cleanup.sql`:
- Keeps **33 active tables** covering Auth/Profiles/Preferences/Watchlists/Stock Notes, Universe, Orderbook/Realtime/Market Board Minute Replay, KFSP Ratings & TTAI, Market Insights & AI Conclusion, and `system_settings`/`system_job_runs`.
- Drops **48 retired tables** (AI Council, Wyckoff, Chart/OHLCV/Corporate Actions/Adjustments, Research Reports, Portfolio, unused admin/EOD telemetry), 2 retired views (`wyckoff_latest_by_timeframe`, `market_ohlcv_history_compat`), 1 trigger on `market_universe_runs`, and retired RPC overloads.
- Adds `previous_session_volume bigint` and `previous_session_date date` to `stock_orderbook_snapshots`.
- Schedules active `pg_cron` jobs for `sync-universe-eod-1450-ict`, `kfsp-rating-daily-1505-ict`, `market-insight-eod-1510-ict`, `market-ai-conclusion-1518-ict`, and `kfsp-ttai-history-daily-0710-ict` alongside existing `sync-universe-5m`, `sync-universe-5m-afternoon`, `qeo-board-intraday-minute`, and `market-universe-monthly-0710-ict`.

## Active Supabase Edge Functions

- `orderbook-sync` (uses `stock_orderbook_snapshots` instead of `market_ohlcv_history`, preserves `previous_session_volume` / `previous_session_date`)
- `kfsp-rating-sync`
- `kfsp-ttai-history-sync`
- `market-insight-eod-sync`
- `market-ai-conclusion`
- `market-universe-sync`
- `market-session`

## Verification

```bash
pnpm verify:pr
pnpm build
```

Real-browser QA is required for material `/board` and `/insights` UI changes.

## Secrets & origin guardrails

- Never print, log, or commit `.env.local`, `/opt/qeoindex/env/*`, or Vault secret values.
- `modules/auth/request-security.ts` validates mutation origins against `APP_URL`, `NEXT_PUBLIC_APP_URL`, and Netlify `URL` / `DEPLOY_PRIME_URL` / `DEPLOY_URL`.
- `QEO_MARKET_REALTIME_ALLOWED_ORIGINS` on `qeo-onidel` must include `https://qeoindex.qeoqeo.com` and the active Netlify domain.
