-- Optimize Supabase pg_cron jobs (9 -> 4 grouped jobs) and remove market-ai cronjob.
--   1. qeo-intraday-orderbook-5m   (merges morning, afternoon, and 14:50 EOD orderbook sync; 55s timeout)
--   2. qeo-board-intraday-minute   (skips lunch hour 12:00-12:59 ICT / hour 5 UTC)
--   3. qeo-insights-eod-daily      (merges rating + market-insight + ttai into 1 sequential Edge pipeline at 15:05 ICT T2-T6)
--   4. market-universe-monthly-0710-ict (kept at 07:10 ICT 1st of month)
--   Removed: market-ai-conclusion-1518-ict (AI features retired)

begin;

do $$
declare
  v_job text;
begin
  foreach v_job in array array[
    'sync-universe-5m',
    'sync-universe-5m-afternoon',
    'sync-universe-eod-1450-ict',
    'qeo-intraday-orderbook-5m',
    'qeo-board-intraday-minute',
    'kfsp-rating-daily-1505-ict',
    'market-insight-eod-1510-ict',
    'kfsp-ttai-history-daily-0710-ict',
    'qeo-insights-eod-daily',
    'market-ai-conclusion-1518-ict'
  ] loop
    if exists (select 1 from cron.job where jobname = v_job) then
      perform cron.unschedule(v_job);
    end if;
  end loop;
end
$$;

-- 1. Grouped intraday + EOD orderbook sync (09:00-11:30, 13:00-14:40, 14:50 ICT T2-T6; skips lunch hour 5 UTC)
select cron.schedule(
  'qeo-intraday-orderbook-5m',
  '*/5 2-4,6-7 * * 1-5',
  $cron$
  select net.http_post(
    url := 'https://glwhhrmejlonhyorvtzm.supabase.co/functions/v1/orderbook-sync',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || public.qeo_get_market_close_sync_secret()
    ),
    body := jsonb_build_object(
      'source', 'supabase_pg_cron',
      'session', case
        when (now() at time zone 'Asia/Ho_Chi_Minh')::time <= time '11:31' then 'morning'
        when (now() at time zone 'Asia/Ho_Chi_Minh')::time <= time '14:41' then 'afternoon'
        else 'eod'
      end
    ),
    timeout_milliseconds := 55000
  )
  where (now() at time zone 'Asia/Ho_Chi_Minh')::time between time '09:00' and time '11:31'
     or (now() at time zone 'Asia/Ho_Chi_Minh')::time between time '13:00' and time '14:41'
     or (now() at time zone 'Asia/Ho_Chi_Minh')::time between time '14:50' and time '14:54';
  $cron$
);

-- 2. Intraday market board minute capture (skips lunch hour 12:00-12:59 ICT / hour 5 UTC)
select cron.schedule(
  'qeo-board-intraday-minute',
  '* 2-4,6-7 * * 1-5',
  $cron$select public.qeo_capture_market_board_minute();$cron$
);

-- 3. Grouped EOD Insights pipeline (15:05 ICT T2-T6: kfsp-rating-sync -> market-insight-eod-sync + kfsp-ttai-history-sync)
select cron.schedule(
  'qeo-insights-eod-daily',
  '5 8 * * 1-5',
  $cron$
  select net.http_post(
    url := 'https://glwhhrmejlonhyorvtzm.supabase.co/functions/v1/insights-eod-pipeline',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'X-KFSP-Sync-Secret', public.qeo_get_market_close_sync_secret()
    ),
    body := jsonb_build_object('source', 'supabase_pg_cron'),
    timeout_milliseconds := 120000
  );
  $cron$
);

commit;
