-- Phase 2 Platform Cleanup:
--   - Frontend: Netlify (@netlify/plugin-nextjs)
--   - Backend: 100% Supabase (Auth, Postgres, Storage, Edge Functions, pg_cron)
--   - Realtime WS: Hybrid VPS qeo-onidel relay + Supabase checkpoint bus
--   - Kept features ONLY: Bảng điện (Market Board + Orderbook), Insights thị trường, Chi tiết cổ phiếu (4 data tabs)
--   - Retired: OHLCV/Chart storage, Wyckoff, AI Council, Research Reports, Portfolio, Admin, EOD v4 worker

begin;

-- ============================================================================
-- 1. Unschedule retired pg_cron jobs
-- ============================================================================
do $$
declare
  v_job text;
begin
  foreach v_job in array array[
    'qeoindex-eod-pipeline-1515-ict',
    'qeoindex-chart-intraday-maintenance-1450-ict',
    'qeoindex-chart-archive-catchup-1645-ict',
    'qeoindex-chart-universe-bootstrap-retry',
    'research-reports-daily-0705-ict',
    'kfsp-rating-daily-7am-ict',
    'kfsp-rating-daily-1505-ict',
    'kfsp-ttai-history-daily-1am-ict',
    'kfsp-ttai-history-daily-0710-ict',
    'kfsp-ttai-history-hourly',
    'market-insight-eod-1510-ict',
    'market-ai-conclusion-1518-ict',
    'sync-universe-eod-1445',
    'sync-universe-eod-1450',
    'sync-universe-eod-1450-ict'
  ] loop
    if exists (select 1 from cron.job where jobname = v_job) then
      perform cron.unschedule(v_job);
    end if;
  end loop;
end
$$;

-- ============================================================================
-- 2. Add previous_session_volume / previous_session_date to stock_orderbook_snapshots
--    so Bảng ngành volume progress bar works without market_ohlcv_history.
-- ============================================================================
alter table if exists public.stock_orderbook_snapshots
  add column if not exists previous_session_volume bigint,
  add column if not exists previous_session_date date;

-- Backfill prior-session volume/date from market_ohlcv_history before dropping it
do $$
begin
  if to_regclass('public.stock_orderbook_snapshots') is not null
     and to_regclass('public.market_ohlcv_history') is not null then
    update public.stock_orderbook_snapshots s
    set
      previous_session_volume = prev.volume::bigint,
      previous_session_date = prev.session_date
    from (
      select distinct on (s2.symbol)
        s2.symbol,
        h.volume,
        (h.bar_time at time zone 'Asia/Ho_Chi_Minh')::date as session_date
      from public.stock_orderbook_snapshots s2
      join public.market_ohlcv_history h
        on upper(h.ticker) = upper(s2.symbol)
       and h.timeframe = '1D'
       and h.volume > 0
       and (h.bar_time at time zone 'Asia/Ho_Chi_Minh')::date < s2.session_date
      order by s2.symbol, h.bar_time desc
    ) prev
    where s.symbol = prev.symbol
      and (s.previous_session_volume is null or s.previous_session_date is null);
  end if;
end
$$;

-- ============================================================================
-- 3. Drop retired triggers on kept tables (must precede function/table drops)
-- ============================================================================
drop trigger if exists qeo_market_universe_publish_chart_bootstrap on public.market_universe_runs;

-- ============================================================================
-- 4. Drop retired views
-- ============================================================================
drop view if exists public.wyckoff_latest_by_timeframe;
drop view if exists public.market_ohlcv_history_compat;

-- ============================================================================
-- 5. Drop retired NON-TRIGGER functions first (some return retired table row types)
-- ============================================================================
do $$
declare
  v_sig text;
begin
  for v_sig in
    select p.oid::regprocedure::text
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.prorettype <> 'trigger'::regtype
      and p.proname = any(array[
        -- AI Council
        'refresh_ai_council_agent_stats',
        'refresh_ai_council_confirmations',
        'refresh_ai_council_outcomes',
        -- Wyckoff
        'qeo_run_wyckoff_build_artifact_cleanup',
        -- Chart / OHLCV / Corporate Actions / Adjustments
        'persist_corporate_action_notice',
        'qeo_archive_retention_preflight',
        'qeo_chart_intraday_coverage',
        'qeo_chart_intraday_row_content_digest',
        'qeo_chart_intraday_session_coverage',
        'qeo_chart_intraday_session_lock_key',
        'qeo_chart_storage_capacity',
        'qeo_claim_chart_universe_bootstrap_transition',
        'qeo_dispatch_chart_universe_bootstrap_transition',
        'qeo_ensure_chart_intraday_session_partition_locked',
        'qeo_finish_chart_universe_bootstrap_transition',
        'qeo_market_daily_integrity_report',
        'qeo_market_daily_integrity_report_scoped',
        'qeo_market_ohlcv_coverage',
        'qeo_market_ohlcv_provenance_backfill_batch',
        'qeo_market_ohlcv_recent',
        'qeo_market_ohlcv_recent_grouped',
        'qeo_persist_adjustment_factor_candidate',
        'qeo_persist_raw_daily_observation',
        'qeo_prepare_chart_universe_bootstrap_transition',
        'qeo_prune_verified_chart_daily_partition',
        'qeo_prune_verified_chart_intraday_partition',
        'qeo_publish_chart_derived_hourly_generation',
        'qeo_upsert_chart_intraday_bars',
        -- Research Reports
        'qeo_acquire_research_report_analysis_lease',
        'qeo_hydrate_research_report_chunks',
        'qeo_publish_research_report_analysis',
        'qeo_release_research_report_analysis_lease',
        'qeo_search_research_report_chunks',
        'qeo_trigger_research_report_image_backfill',
        'qeo_trigger_research_reports_daily',
        -- Portfolio
        'qeo_create_portfolio_money_management_plan',
        'qeo143_backfill_legacy_portfolio_trades',
        -- Admin / EOD v4
        'qeo_admin_cron_snapshot',
        'qeo_admin_reset_system_setting',
        'qeo_admin_set_system_setting',
        'qeo_run_job_telemetry_cleanup',
        'qeo_run_safe_retention_cleanup',
        'qeo_trigger_eod_pipeline',
        'qeo_trigger_eod_pipeline_backfill'
      ])
  loop
    execute format('drop function if exists %s', v_sig);
  end loop;
end
$$;

-- ============================================================================
-- 6. Drop retired tables (child tables before parent tables, no CASCADE)
-- ============================================================================
-- AI Council (11)
drop table if exists public.ai_council_llm_evidence;
drop table if exists public.ai_council_llm_debates;
drop table if exists public.ai_council_llm_research_contexts;
drop table if exists public.ai_council_report_evidence_snapshots;
drop table if exists public.ai_council_ticker_knowledge_snapshots;
drop table if exists public.ai_council_confirmations;
drop table if exists public.ai_council_outcomes;
drop table if exists public.ai_council_votes;
drop table if exists public.ai_council_agent_stats;
drop table if exists public.ai_council_market_benchmarks;
drop table if exists public.ai_council_runs;

-- Wyckoff (4)
drop table if exists public.wyckoff_chart_series;
drop table if exists public.wyckoff_build_artifacts;
drop table if exists public.wyckoff_analysis_snapshots;
drop table if exists public.wyckoff_scan_runs;

-- Chart / OHLCV / Corporate Actions / Price Adjustments (15)
drop table if exists public.chart_daily_history_state;
drop table if exists public.chart_universe_bootstrap_tickers;
drop table if exists public.chart_universe_bootstrap_transitions;
drop table if exists public.corporate_actions;
drop table if exists public.corporate_action_source_evidence;
drop table if exists public.market_adjusted_daily_rollout;
drop table if exists public.market_ohlcv_adjusted_daily;
drop table if exists public.market_price_adjustment_factors;
drop table if exists public.market_adjustment_factor_runs;
drop table if exists public.market_ohlcv_daily_quarantine;
drop table if exists public.market_ohlcv_bootstrap_state;
drop table if exists public.market_ohlcv_history;
drop table if exists public.market_ohlcv_provenance;
drop table if exists public.market_ohlcv_raw_daily;
drop table if exists public.market_ohlcv_raw_daily_evidence;

-- Research Reports (6) — break circular FK before dropping analyses
alter table if exists public.market_research_reports
  drop constraint if exists market_research_reports_summary_image_analysis_id_fkey;
drop table if exists public.market_research_report_chunks;
drop table if exists public.market_research_report_ticker_mentions;
drop table if exists public.market_research_report_analyses;
drop table if exists public.market_research_report_analysis_leases;
drop table if exists public.market_research_report_run_items;
drop table if exists public.market_research_reports;

-- Portfolio (11)
drop table if exists public.portfolio_trade_stop_exit_fills;
drop table if exists public.portfolio_trade_stop_events;
drop table if exists public.portfolio_trade_journal_entries;
drop table if exists public.portfolio_transactions;
drop table if exists public.portfolio_trades;
drop table if exists public.portfolio_external_cash_flows;
drop table if exists public.portfolio_money_management_plans;
drop table if exists public.portfolio_risk_profile_attempts;
drop table if exists public.portfolio_discipline_profile_attempts;
drop table if exists public.qeo143_legacy_migration_audit;
drop table if exists public.portfolios;

-- Retired Admin/EOD Telemetry (3)
drop table if exists public.system_job_ticker_attempts;
drop table if exists public.system_job_phases;
drop table if exists public.system_audit_log;

-- ============================================================================
-- 7. Drop retired TRIGGER functions (after tables/triggers are gone)
-- ============================================================================
do $$
declare
  v_sig text;
begin
  for v_sig in
    select p.oid::regprocedure::text
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.prorettype = 'trigger'::regtype
      and p.proname = any(array[
        'qeo_reject_ai_council_llm_evidence_update',
        'qeo_reject_ai_council_llm_research_context_update',
        'qeo_reject_ai_council_report_evidence_snapshot_update',
        'qeo_reject_ai_council_ticker_knowledge_snapshot_update',
        'qeo_after_market_universe_publish_chart_bootstrap',
        'qeo_canonicalize_daily_ohlcv_session_time',
        'qeo_guard_daily_ohlcv_trading_session',
        'qeo_market_ohlcv_provenance_consistency_guard',
        'qeo_market_ohlcv_provenance_identity_immutable_guard',
        'qeo_preserve_daily_ohlcv_provider_precedence',
        'qeo_reject_raw_daily_evidence_mutation',
        'qeo_stamp_chart_intraday_content_identity'
      ])
  loop
    execute format('drop function if exists %s', v_sig);
  end loop;
end
$$;

-- ============================================================================
-- 8. Schedule 100% Supabase pg_cron jobs for active Edge Functions
--    (Keeps existing sync-universe-5m, sync-universe-5m-afternoon,
--     qeo-board-intraday-minute, and market-universe-monthly-0710-ict.)
-- ============================================================================

-- Final EOD orderbook snapshot at 14:50 ICT weekdays (07:50 UTC)
select cron.schedule(
  'sync-universe-eod-1450-ict',
  '50 7 * * 1-5',
  $cron$
  select net.http_post(
    url := 'https://glwhhrmejlonhyorvtzm.supabase.co/functions/v1/orderbook-sync',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || public.qeo_get_market_close_sync_secret()
    ),
    body := '{"source": "supabase_pg_cron", "session": "eod"}'::jsonb,
    timeout_milliseconds := 55000
  );
  $cron$
);

-- KFSP daily stock ratings at 15:05 ICT weekdays (08:05 UTC)
select cron.schedule(
  'kfsp-rating-daily-1505-ict',
  '5 8 * * 1-5',
  $cron$
  select net.http_post(
    url := 'https://glwhhrmejlonhyorvtzm.supabase.co/functions/v1/kfsp-rating-sync',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'X-KFSP-Sync-Secret', coalesce(
        (select decrypted_secret from vault.decrypted_secrets where name = 'kfsp_sync_secret' limit 1),
        ''
      )
    ),
    body := jsonb_build_object('source', 'supabase_pg_cron'),
    timeout_milliseconds := 55000
  );
  $cron$
);

-- Market Insight EOD snapshot at 15:10 ICT weekdays (08:10 UTC)
select cron.schedule(
  'market-insight-eod-1510-ict',
  '10 8 * * 1-5',
  $cron$
  select net.http_post(
    url := 'https://glwhhrmejlonhyorvtzm.supabase.co/functions/v1/market-insight-eod-sync',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'X-KFSP-Sync-Secret', coalesce(
        (select decrypted_secret from vault.decrypted_secrets where name = 'kfsp_sync_secret' limit 1),
        ''
      )
    ),
    body := jsonb_build_object('trigger', 'supabase_pg_cron'),
    timeout_milliseconds := 55000
  );
  $cron$
);

-- Market AI Conclusion at 15:18 ICT weekdays (08:18 UTC)
select cron.schedule(
  'market-ai-conclusion-1518-ict',
  '18 8 * * 1-5',
  $cron$
  select public.dispatch_market_ai_conclusion('latest');
  $cron$
);

-- KFSP TTAI quarterly history refresh daily at 07:10 ICT (00:10 UTC)
select cron.schedule(
  'kfsp-ttai-history-daily-0710-ict',
  '10 0 * * *',
  $cron$
  select net.http_post(
    url := 'https://glwhhrmejlonhyorvtzm.supabase.co/functions/v1/kfsp-ttai-history-sync',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'X-KFSP-Sync-Secret', coalesce(
        (select decrypted_secret from vault.decrypted_secrets where name = 'kfsp_sync_secret' limit 1),
        ''
      )
    ),
    body := jsonb_build_object('source', 'supabase_pg_cron'),
    timeout_milliseconds := 55000
  );
  $cron$
);

commit;
