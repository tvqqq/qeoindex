# QeoIndex documentation

Last updated: 2026-12-22 (Phase 2 refactor: Netlify + 100% Supabase backend + VPS `qeo-onidel` hybrid WS).

## Source-of-truth hierarchy

1. `AGENTS.md` — repository invariants and UI performance rules.
2. `docs/HANDOVER.md` — active Phase 2 production architecture and operational contract.
3. Domain docs below.
4. Runtime code, `supabase/migrations/`, `supabase/functions/`, and tests.

## Active architecture at a glance

- **Frontend:** Next.js 16 on **Netlify** (`@netlify/plugin-nextjs`). Vercel, GCP/Firebase, and Upstash Redis are retired.
- **Backend:** **100% Supabase** (`glwhhrmejlonhyorvtzm`) — Postgres, Auth, Storage (`stock-logo`), Edge Functions, `pg_cron`.
- **Realtime WS:** Hybrid Go relay (`services/market-realtime-worker`) on VPS **`qeo-onidel`**, connecting upstream to DNSE once, checkpointing to Supabase `market_realtime_bus`, and serving `wss://realtime.qeoqeo.com/ws`.
- **Kept features only:** `/board` (`Chart 1m` VN-Index/VN30F1M auto-shown below 1280px, `Bảng điện`, `Bảng ngành`, Orderbook popup, Market Context strip) and `/insights` + `/insights/[ticker]` (4 data tabs + Watchlist + Stock Notes).
- **Retired:** OHLCV/Chart storage & UI (except inline `/board` `Chart 1m`), Wyckoff, AI Council, Research Reports, Portfolio, `/admin`, `services/eod-worker`, `workflows/`.

## Active docs

| Document | Role |
| --- | --- |
| [`HANDOVER.md`](./HANDOVER.md) | Canonical Phase 2 production architecture and operations. |
| [`market-board.md`](./market-board.md) | Market-board bootstrap, realtime path, filters, and performance. |
| [`insights-homepage.md`](./insights-homepage.md) | `/insights` architecture and data ownership. |
| [`insights-handover.md`](./insights-handover.md) | KFSP provider/storage contract. |
| [`insights-rating-model.md`](./insights-rating-model.md) | Qeo rating formulas and thresholds. |
| [`insights-design.md`](./insights-design.md) | Insights UI/UX and accessibility contract. |
| [`insights-ttai-history.md`](./insights-ttai-history.md) | TTAI history storage and rendering. |
| [`UI_LESSONS_LEARNED.md`](./UI_LESSONS_LEARNED.md) | Mandatory UI performance rules. |
| [`auth.md`](./auth.md) | Supabase Auth, sessions, feature gates, and RLS. |
| [`security.md`](./security.md) | Security requirements and audit boundaries. |
| [`finhay-live-adapter.md`](./finhay-live-adapter.md) | Optional Finhay live adapter contract. |
| [`operations/beszel.md`](./operations/beszel.md) | Private Beszel host monitoring on `qeo-onidel`. |
| [`operations/ops-dashboard.md`](./operations/ops-dashboard.md) | Private ops dashboard on `qeo-onidel`. |
