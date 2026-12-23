<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## QeoIndex project orientation

- Read `docs/README.md` after this file for the documentation map and source-of-truth hierarchy.
- Read `docs/HANDOVER.md` before material implementation. It is the canonical active architecture, source-of-truth, validation, deployment, and troubleshooting guide.
- Use `docs/market-board.md` for the detailed realtime/EOD market-board data flow.
- Before any UI/design implementation or review, read `docs/UI_LESSONS_LEARNED.md`. Its UI performance rules are mandatory for all agents.
- Treat Linear as the current work-state source. Do not add repo-wide `NEXT_AGENT_*`, `*-LEGACY` handoffs, or copy-ready status dumps; update canonical docs when architecture changes and use Git history for historical context.

## Mandatory UI design and performance invariants

- Realtime, chart, canvas, order-book, and dense-table screens are performance-sensitive by default. Stable interaction and low CPU/GPU cost take priority over decorative fidelity.
- Do not add large persistent `backdrop-filter` / `backdrop-blur-*` surfaces near charts, canvas, realtime boards, or dense tables unless browser profiling demonstrates they are safe.
- Avoid CSS `filter` stacks such as `drop-shadow(...)`, blur, or brightness on large/frequently repainting UI. Prefer borders, backgrounds, gradients, and small bounded `box-shadow`.
- Do not move decorative typography/font classes to a page root solely to style a small subset of children. Scope typography to the component that needs it.
- Do not use `transition-all` in performance-sensitive UI. Transition only the required properties; prefer transform/opacity for motion and honor `prefers-reduced-motion`.
- Dense/dynamic ticker links must not rely on automatic Next.js viewport prefetch. Use `prefetch={false}` or the project intent-prefetch helper. Review even small new dynamic links when they mount beside a heavy chart.
- Keep chart/canvas containers dimensionally stable. Do not introduce ancestor layout animation, cosmetic remounts, or overlapping compositor-heavy effects that can force resize/repaint loops.
- When debugging UI jitter, inspect React renders, layout/style recalculation, paint/compositing/GPU layers, and background navigation/network work. Do not assume the chart library is the cause without comparing the surrounding shell to the last known-good commit.
- Mockups and shadcn/SmoothUI examples define visual intent, not mandatory rendering primitives. Agents must simplify expensive blur/glow/filter/animation effects when needed to preserve responsiveness.
- Every UI performance regression fix should add a deterministic guardrail where practical, and material chart/realtime UI changes require a real-browser visual check before release.

## Git and production deployment invariants

- `main` is the only deployment-enabled Git branch. **Netlify** Git Integration is the single source of truth for frontend production deployments (`netlify.toml` + `@netlify/plugin-nextjs`). Vercel and GCP/Firebase App Hosting are retired.
- **Backend** runs 100% on **Supabase** (Postgres, Auth, Storage, Edge Functions, `pg_cron`).
- **Realtime WS** runs in hybrid mode on VPS **`qeo-onidel`** (`services/market-realtime-worker`), maintaining centralized DNSE upstream sockets, writing recovery checkpoints to Supabase `market_realtime_bus`, and serving `wss://realtime.qeoqeo.com/ws`.
- Verify changes with `pnpm verify:pr` and `pnpm build` (and GitHub Actions `Verify` workflow on `main`).
- After finishing and verifying code changes (`pnpm verify:pr` and `pnpm build`), immediately ship them into `main` to trigger auto-deploy of the latest code to production (push a short-lived branch, open a PR to `main`, wait for the required `verify` check to pass, squash-merge with `--delete-branch`, and sync local `main` with `origin/main`).
- Never print, log, or commit secret values.

## Supabase production deployment invariants

- Whenever changes are made to Supabase resources:
  - Database schema / migrations in `supabase/migrations/`: immediately run `npx supabase db push` to apply migrations to Supabase production database.
  - Edge Functions in `supabase/functions/<name>/`: immediately run `npx supabase functions deploy <name> --no-verify-jwt` to deploy Edge Functions to Supabase production.
