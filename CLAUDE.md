# QeoIndex Claude Entry Point

Read [AGENTS.md](./AGENTS.md), [docs/README.md](./docs/README.md), and [docs/HANDOVER.md](./docs/HANDOVER.md) first.

## Architecture (Phase 2)

- **Frontend:** Next.js 16 on **Netlify** (`@netlify/plugin-nextjs`). No Vercel, GCP/Firebase, or Upstash Redis.
- **Backend:** **100% Supabase** (`glwhhrmejlonhyorvtzm`) — Postgres, Auth, Storage, Edge Functions, `pg_cron`.
- **Realtime WS:** Hybrid Go relay (`services/market-realtime-worker`) on VPS **`qeo-onidel`**.
- **Kept features only:** `/board` (no `Chart 1m` tab), `/insights`, and `/insights/[ticker]` (4 data tabs + Watchlist + Notes).
