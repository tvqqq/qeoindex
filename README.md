# QeoIndex — Phase 2 Architecture

QeoIndex is a Vietnamese stock market workspace focused on two fast, reliable core surfaces:

1. **Bảng điện (`/board`)** — Realtime priceboard (`Bảng điện`, `Bảng ngành`), 4-card market context strip, Filter CP, mini sparklines, and Orderbook popup.
2. **Insights thị trường (`/insights`) & Chi tiết cổ phiếu (`/insights/[ticker]`)** — Market Close dashboard (including Market AI Conclusion), Qeo Rating table, Sector Map, Market Bubbles, TTAI dashboard, and 4-tab Stock Detail view (`Tổng quan`, `Thông tin doanh nghiệp`, `Phân tích TA`, `TTAI`) with Watchlist & Stock Notes.

## Stack

- **Frontend:** Next.js 16 on **Netlify** (`@netlify/plugin-nextjs`). No Vercel, GCP, Firebase App Hosting, or Upstash Redis.
- **Backend:** **100% Supabase** (`glwhhrmejlonhyorvtzm`, Singapore) — Postgres, Auth, Storage (`stock-logo`), Edge Functions, and `pg_cron` scheduling.
- **Realtime WS (Hybrid):** `services/market-realtime-worker` (Go) runs on VPS **`qeo-onidel`**, maintaining a single centralized set of DNSE upstream WebSockets, writing recovery checkpoints to Supabase `market_realtime_bus`, and serving the authenticated browser relay `wss://realtime.qeoqeo.com/ws`.

## Active Supabase Edge Functions

Scheduled via `pg_cron` inside Supabase:
- `orderbook-sync` — intraday & EOD orderbook snapshots (preserves `previous_session_volume` / `previous_session_date`).
- `kfsp-rating-sync` — daily stock ratings & canonical universe candidates (15:05 ICT weekdays).
- `market-insight-eod-sync` — daily market-close insight snapshot (15:10 ICT weekdays).
- `market-ai-conclusion` — daily Market AI conclusion (15:18 ICT weekdays via `dispatch_market_ai_conclusion`).
- `kfsp-ttai-history-sync` — quarterly TTAI history refresh (07:10 ICT daily).
- `market-universe-sync` — monthly Top Stocks 200 universe refresh (07:10 ICT, 1st of month).
- `market-session` — trading session helper.

## Local commands

```bash
pnpm install
pnpm dev
pnpm verify:pr
pnpm build
```

See [docs/README.md](./docs/README.md) and [docs/HANDOVER.md](./docs/HANDOVER.md).
