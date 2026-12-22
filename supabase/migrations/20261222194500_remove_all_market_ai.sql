-- 100% AI cleanup: remove Market AI Conclusion schema, RPCs, leftover AI Council RPC/setting, and AI Vault secrets.

begin;

-- 1. Ensure no AI cronjob exists
do $$
begin
  if exists (select 1 from cron.job where jobname = 'market-ai-conclusion-1518-ict') then
    perform cron.unschedule('market-ai-conclusion-1518-ict');
  end if;
end
$$;

-- 2. Drop Market AI & leftover AI Council non-trigger functions
drop function if exists public.claim_market_ai_conclusion(text, date, timestamptz, text, text, text, text, jsonb);
drop function if exists public.complete_market_ai_conclusion(uuid, uuid, text, text, jsonb, jsonb, text, integer, integer, numeric, text);
drop function if exists public.dispatch_market_ai_conclusion(text, date);
drop function if exists public.mark_market_ai_completion_unknown(uuid, uuid, text);
drop function if exists public.start_market_ai_conclusion_model(uuid, uuid);
drop function if exists public.qeo_verify_market_ai_dispatch_secret(text);
drop function if exists public.qeo_trigger_ai_council_debate_backfill(date);

-- 3. Drop Market AI table (also drops its trigger)
drop table if exists public.market_ai_conclusions;

-- 4. Drop Market AI trigger function after table is gone
drop function if exists public.market_ai_conclusion_guard();

-- 5. Remove leftover AI Council setting & AI Vault secrets
delete from public.system_settings
where key = 'ai_council.llm_enabled';

delete from vault.secrets
where name in ('market_ai_conclusion_secret', 'market_ai_supabase_url');

commit;
