export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      insights_stock_ratings: {
        Row: {
          as_of_date: string
          average_volume_50_sessions: number | null
          beta: number | null
          company_name: string | null
          created_at: string
          exchange: string | null
          fetched_at: string
          id: number
          is_published: boolean
          kfsp_canslim_score: number | null
          kfsp_composite_score: number | null
          kfsp_contract_version: number
          kfsp_metrics: Json
          kfsp_price_potential: string | null
          kfsp_score_4m: number | null
          kfsp_sector_rrg_state: string | null
          kfsp_sector_rs_score: number | null
          kfsp_stock_rrg_state: string | null
          kfsp_stock_rs_score: number | null
          market_cap_billion: number | null
          monthly_change_pct: number | null
          pb_ttm: number | null
          pe_ttm: number | null
          price: number | null
          price_change_pct: number | null
          rs_medium: number | null
          rs_short: number | null
          rsi_14: number | null
          sector: string | null
          source: string
          source_url: string | null
          sync_run_id: string | null
          ticker: string
          updated_at: string
          weekly_change_pct: number | null
        }
        Insert: {
          as_of_date: string
          average_volume_50_sessions?: number | null
          beta?: number | null
          company_name?: string | null
          created_at?: string
          exchange?: string | null
          fetched_at?: string
          id?: number
          is_published?: boolean
          kfsp_canslim_score?: number | null
          kfsp_composite_score?: number | null
          kfsp_contract_version?: number
          kfsp_metrics?: Json
          kfsp_price_potential?: string | null
          kfsp_score_4m?: number | null
          kfsp_sector_rrg_state?: string | null
          kfsp_sector_rs_score?: number | null
          kfsp_stock_rrg_state?: string | null
          kfsp_stock_rs_score?: number | null
          market_cap_billion?: number | null
          monthly_change_pct?: number | null
          pb_ttm?: number | null
          pe_ttm?: number | null
          price?: number | null
          price_change_pct?: number | null
          rs_medium?: number | null
          rs_short?: number | null
          rsi_14?: number | null
          sector?: string | null
          source?: string
          source_url?: string | null
          sync_run_id?: string | null
          ticker: string
          updated_at?: string
          weekly_change_pct?: number | null
        }
        Update: {
          as_of_date?: string
          average_volume_50_sessions?: number | null
          beta?: number | null
          company_name?: string | null
          created_at?: string
          exchange?: string | null
          fetched_at?: string
          id?: number
          is_published?: boolean
          kfsp_canslim_score?: number | null
          kfsp_composite_score?: number | null
          kfsp_contract_version?: number
          kfsp_metrics?: Json
          kfsp_price_potential?: string | null
          kfsp_score_4m?: number | null
          kfsp_sector_rrg_state?: string | null
          kfsp_sector_rs_score?: number | null
          kfsp_stock_rrg_state?: string | null
          kfsp_stock_rs_score?: number | null
          market_cap_billion?: number | null
          monthly_change_pct?: number | null
          pb_ttm?: number | null
          pe_ttm?: number | null
          price?: number | null
          price_change_pct?: number | null
          rs_medium?: number | null
          rs_short?: number | null
          rsi_14?: number | null
          sector?: string | null
          source?: string
          source_url?: string | null
          sync_run_id?: string | null
          ticker?: string
          updated_at?: string
          weekly_change_pct?: number | null
        }
        Relationships: []
      }
      kfsp_manual_dispatch_runs: {
        Row: {
          completed_at: string | null
          dispatched_at: string
          error_code: string | null
          error_message: string | null
          final_summary: Json | null
          job_key: string
          net_request_id: number | null
          reason: string
          request_body: Json
          request_id: string
          requested_by: string
          started_at: string | null
          status: string | null
          sync_run_id: string | null
          system_job_run_id: string | null
        }
        Insert: {
          completed_at?: string | null
          dispatched_at?: string
          error_code?: string | null
          error_message?: string | null
          final_summary?: Json | null
          job_key: string
          net_request_id?: number | null
          reason: string
          request_body: Json
          request_id: string
          requested_by: string
          started_at?: string | null
          status?: string | null
          sync_run_id?: string | null
          system_job_run_id?: string | null
        }
        Update: {
          completed_at?: string | null
          dispatched_at?: string
          error_code?: string | null
          error_message?: string | null
          final_summary?: Json | null
          job_key?: string
          net_request_id?: number | null
          reason?: string
          request_body?: Json
          request_id?: string
          requested_by?: string
          started_at?: string | null
          status?: string | null
          sync_run_id?: string | null
          system_job_run_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kfsp_manual_dispatch_runs_system_job_run_id_fkey"
            columns: ["system_job_run_id"]
            isOneToOne: false
            referencedRelation: "system_job_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      kfsp_rating_raw_evidence: {
        Row: {
          as_of_date: string
          created_at: string
          expires_at: string
          fetched_at: string
          raw_payload: Json
          sync_run_id: string
          ticker: string
        }
        Insert: {
          as_of_date: string
          created_at?: string
          expires_at: string
          fetched_at: string
          raw_payload: Json
          sync_run_id: string
          ticker: string
        }
        Update: {
          as_of_date?: string
          created_at?: string
          expires_at?: string
          fetched_at?: string
          raw_payload?: Json
          sync_run_id?: string
          ticker?: string
        }
        Relationships: []
      }
      kfsp_rating_staging: {
        Row: {
          as_of_date: string
          average_volume_50_sessions: number | null
          beta: number | null
          company_name: string | null
          exchange: string | null
          fetched_at: string
          industry_group: string | null
          kfsp_canslim_score: number | null
          kfsp_composite_score: number | null
          kfsp_metrics: Json
          kfsp_price_potential: string | null
          kfsp_score_4m: number | null
          kfsp_sector_rrg_state: string | null
          kfsp_sector_rs_score: number | null
          kfsp_stock_rrg_state: string | null
          kfsp_stock_rs_score: number | null
          market_cap_billion: number | null
          monthly_change_pct: number | null
          pb_ttm: number | null
          pe_ttm: number | null
          price: number | null
          price_change_pct: number | null
          raw_payload: Json
          rs_medium: number | null
          rs_short: number | null
          rsi_14: number | null
          sector: string | null
          sync_run_id: string
          ticker: string
          weekly_change_pct: number | null
        }
        Insert: {
          as_of_date: string
          average_volume_50_sessions?: number | null
          beta?: number | null
          company_name?: string | null
          exchange?: string | null
          fetched_at: string
          industry_group?: string | null
          kfsp_canslim_score?: number | null
          kfsp_composite_score?: number | null
          kfsp_metrics: Json
          kfsp_price_potential?: string | null
          kfsp_score_4m?: number | null
          kfsp_sector_rrg_state?: string | null
          kfsp_sector_rs_score?: number | null
          kfsp_stock_rrg_state?: string | null
          kfsp_stock_rs_score?: number | null
          market_cap_billion?: number | null
          monthly_change_pct?: number | null
          pb_ttm?: number | null
          pe_ttm?: number | null
          price?: number | null
          price_change_pct?: number | null
          raw_payload: Json
          rs_medium?: number | null
          rs_short?: number | null
          rsi_14?: number | null
          sector?: string | null
          sync_run_id: string
          ticker: string
          weekly_change_pct?: number | null
        }
        Update: {
          as_of_date?: string
          average_volume_50_sessions?: number | null
          beta?: number | null
          company_name?: string | null
          exchange?: string | null
          fetched_at?: string
          industry_group?: string | null
          kfsp_canslim_score?: number | null
          kfsp_composite_score?: number | null
          kfsp_metrics?: Json
          kfsp_price_potential?: string | null
          kfsp_score_4m?: number | null
          kfsp_sector_rrg_state?: string | null
          kfsp_sector_rs_score?: number | null
          kfsp_stock_rrg_state?: string | null
          kfsp_stock_rs_score?: number | null
          market_cap_billion?: number | null
          monthly_change_pct?: number | null
          pb_ttm?: number | null
          pe_ttm?: number | null
          price?: number | null
          price_change_pct?: number | null
          raw_payload?: Json
          rs_medium?: number | null
          rs_short?: number | null
          rsi_14?: number | null
          sector?: string | null
          sync_run_id?: string
          ticker?: string
          weekly_change_pct?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "kfsp_rating_staging_sync_run_id_fkey"
            columns: ["sync_run_id"]
            isOneToOne: false
            referencedRelation: "kfsp_rating_sync_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      kfsp_rating_sync_runs: {
        Row: {
          as_of_date: string
          completed_at: string | null
          contract_version: number
          created_at: string
          error_code: string | null
          error_message: string | null
          id: string
          provider: string
          provider_row_count: number
          published_row_count: number
          staged_row_count: number
          started_at: string
          status: string
          token_refreshed: boolean
        }
        Insert: {
          as_of_date: string
          completed_at?: string | null
          contract_version?: number
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          id: string
          provider?: string
          provider_row_count?: number
          published_row_count?: number
          staged_row_count?: number
          started_at?: string
          status: string
          token_refreshed?: boolean
        }
        Update: {
          as_of_date?: string
          completed_at?: string | null
          contract_version?: number
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          provider?: string
          provider_row_count?: number
          published_row_count?: number
          staged_row_count?: number
          started_at?: string
          status?: string
          token_refreshed?: boolean
        }
        Relationships: []
      }
      kfsp_ttai_quarterly_history: {
        Row: {
          canslim_components: Json
          canslim_score: number | null
          created_at: string
          fetched_at: string
          fourm_components: Json
          fourm_score: number | null
          period: string
          period_quarter: number
          period_year: number
          source: string
          ticker: string
          updated_at: string
        }
        Insert: {
          canslim_components?: Json
          canslim_score?: number | null
          created_at?: string
          fetched_at?: string
          fourm_components?: Json
          fourm_score?: number | null
          period: string
          period_quarter: number
          period_year: number
          source?: string
          ticker: string
          updated_at?: string
        }
        Update: {
          canslim_components?: Json
          canslim_score?: number | null
          created_at?: string
          fetched_at?: string
          fourm_components?: Json
          fourm_score?: number | null
          period?: string
          period_quarter?: number
          period_year?: number
          source?: string
          ticker?: string
          updated_at?: string
        }
        Relationships: []
      }
      kfsp_ttai_sync_runs: {
        Row: {
          candidate_count: number
          completed_at: string | null
          error_message: string | null
          failed_count: number
          id: string
          latest_rating_date: string | null
          processed_count: number
          started_at: string
          status: string
        }
        Insert: {
          candidate_count?: number
          completed_at?: string | null
          error_message?: string | null
          failed_count?: number
          id: string
          latest_rating_date?: string | null
          processed_count?: number
          started_at?: string
          status: string
        }
        Update: {
          candidate_count?: number
          completed_at?: string | null
          error_message?: string | null
          failed_count?: number
          id?: string
          latest_rating_date?: string | null
          processed_count?: number
          started_at?: string
          status?: string
        }
        Relationships: []
      }
      kfsp_ttai_sync_state: {
        Row: {
          financial_period: string | null
          last_error: string | null
          last_success_at: string | null
          latest_provider_period: string | null
          ticker: string
          updated_at: string
        }
        Insert: {
          financial_period?: string | null
          last_error?: string | null
          last_success_at?: string | null
          latest_provider_period?: string | null
          ticker: string
          updated_at?: string
        }
        Update: {
          financial_period?: string | null
          last_error?: string | null
          last_success_at?: string | null
          latest_provider_period?: string | null
          ticker?: string
          updated_at?: string
        }
        Relationships: []
      }
      kfsp_universe_candidate_snapshots: {
        Row: {
          as_of_date: string
          average_volume_50_sessions: number | null
          company_name: string | null
          exchange: string | null
          fetched_at: string
          market_cap_billion: number | null
          pb_ttm: number | null
          pe_ttm: number | null
          price: number | null
          price_change_pct: number | null
          sector: string | null
          sync_run_id: string
          ticker: string
          traded_value_1d_billion: number | null
          volume_1d: number | null
        }
        Insert: {
          as_of_date: string
          average_volume_50_sessions?: number | null
          company_name?: string | null
          exchange?: string | null
          fetched_at?: string
          market_cap_billion?: number | null
          pb_ttm?: number | null
          pe_ttm?: number | null
          price?: number | null
          price_change_pct?: number | null
          sector?: string | null
          sync_run_id: string
          ticker: string
          traded_value_1d_billion?: number | null
          volume_1d?: number | null
        }
        Update: {
          as_of_date?: string
          average_volume_50_sessions?: number | null
          company_name?: string | null
          exchange?: string | null
          fetched_at?: string
          market_cap_billion?: number | null
          pb_ttm?: number | null
          pe_ttm?: number | null
          price?: number | null
          price_change_pct?: number | null
          sector?: string | null
          sync_run_id?: string
          ticker?: string
          traded_value_1d_billion?: number | null
          volume_1d?: number | null
        }
        Relationships: []
      }
      market_ai_conclusions: {
        Row: {
          as_of: string
          attempt_count: number
          claim_token: string | null
          claimed_at: string | null
          completed_at: string | null
          conclusion_payload: Json
          created_at: string
          error_code: string | null
          estimated_cost_usd: number | null
          evidence_hash: string
          evidence_manifest: Json
          id: string
          input_tokens: number | null
          lease_expires_at: string | null
          model: string | null
          model_started_at: string | null
          output_tokens: number | null
          policy_version: string
          posture: string
          prompt_version: string
          schema_version: string
          session_date: string
          snapshot_id: string
          status: string
          updated_at: string
        }
        Insert: {
          as_of: string
          attempt_count?: number
          claim_token?: string | null
          claimed_at?: string | null
          completed_at?: string | null
          conclusion_payload?: Json
          created_at?: string
          error_code?: string | null
          estimated_cost_usd?: number | null
          evidence_hash: string
          evidence_manifest?: Json
          id?: string
          input_tokens?: number | null
          lease_expires_at?: string | null
          model?: string | null
          model_started_at?: string | null
          output_tokens?: number | null
          policy_version: string
          posture: string
          prompt_version: string
          schema_version: string
          session_date: string
          snapshot_id: string
          status: string
          updated_at?: string
        }
        Update: {
          as_of?: string
          attempt_count?: number
          claim_token?: string | null
          claimed_at?: string | null
          completed_at?: string | null
          conclusion_payload?: Json
          created_at?: string
          error_code?: string | null
          estimated_cost_usd?: number | null
          evidence_hash?: string
          evidence_manifest?: Json
          id?: string
          input_tokens?: number | null
          lease_expires_at?: string | null
          model?: string | null
          model_started_at?: string | null
          output_tokens?: number | null
          policy_version?: string
          posture?: string
          prompt_version?: string
          schema_version?: string
          session_date?: string
          snapshot_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      market_board_intraday_minutes: {
        Row: {
          buy_value: number | null
          covered_symbols: number | null
          kind: string
          minute_at: string
          sell_value: number | null
          session_date: string
          source: string
          source_as_of: string
          traded_value: number | null
          volume: number | null
        }
        Insert: {
          buy_value?: number | null
          covered_symbols?: number | null
          kind: string
          minute_at: string
          sell_value?: number | null
          session_date: string
          source: string
          source_as_of: string
          traded_value?: number | null
          volume?: number | null
        }
        Update: {
          buy_value?: number | null
          covered_symbols?: number | null
          kind?: string
          minute_at?: string
          sell_value?: number | null
          session_date?: string
          source?: string
          source_as_of?: string
          traded_value?: number | null
          volume?: number | null
        }
        Relationships: []
      }
      market_insight_daily: {
        Row: {
          above_ma10_pct: number | null
          above_ma20_pct: number | null
          above_ma200_pct: number | null
          above_ma50_pct: number | null
          as_of: string
          contract_version: number
          created_at: string
          distribution_count: number | null
          distribution_window: string | null
          evidence_refs: Json
          foreign_net_value: number | null
          market_regime: string | null
          missing_fields: Json
          other_flow_net_value: number | null
          proprietary_net_value: number | null
          published_at: string
          quality_status: string
          risk_history: Json
          risk_label: string | null
          risk_score: number | null
          sentiment_history: Json
          sentiment_label: string | null
          sentiment_score: number | null
          session_date: string
          source_timestamp: string | null
          sync_run_id: string | null
          total_matched_volume: number | null
          total_traded_value: number | null
          valuation_history: Json
        }
        Insert: {
          above_ma10_pct?: number | null
          above_ma20_pct?: number | null
          above_ma200_pct?: number | null
          above_ma50_pct?: number | null
          as_of?: string
          contract_version?: number
          created_at?: string
          distribution_count?: number | null
          distribution_window?: string | null
          evidence_refs?: Json
          foreign_net_value?: number | null
          market_regime?: string | null
          missing_fields?: Json
          other_flow_net_value?: number | null
          proprietary_net_value?: number | null
          published_at?: string
          quality_status?: string
          risk_history?: Json
          risk_label?: string | null
          risk_score?: number | null
          sentiment_history?: Json
          sentiment_label?: string | null
          sentiment_score?: number | null
          session_date: string
          source_timestamp?: string | null
          sync_run_id?: string | null
          total_matched_volume?: number | null
          total_traded_value?: number | null
          valuation_history?: Json
        }
        Update: {
          above_ma10_pct?: number | null
          above_ma20_pct?: number | null
          above_ma200_pct?: number | null
          above_ma50_pct?: number | null
          as_of?: string
          contract_version?: number
          created_at?: string
          distribution_count?: number | null
          distribution_window?: string | null
          evidence_refs?: Json
          foreign_net_value?: number | null
          market_regime?: string | null
          missing_fields?: Json
          other_flow_net_value?: number | null
          proprietary_net_value?: number | null
          published_at?: string
          quality_status?: string
          risk_history?: Json
          risk_label?: string | null
          risk_score?: number | null
          sentiment_history?: Json
          sentiment_label?: string | null
          sentiment_score?: number | null
          session_date?: string
          source_timestamp?: string | null
          sync_run_id?: string | null
          total_matched_volume?: number | null
          total_traded_value?: number | null
          valuation_history?: Json
        }
        Relationships: [
          {
            foreignKeyName: "market_insight_daily_sync_run_id_fkey"
            columns: ["sync_run_id"]
            isOneToOne: false
            referencedRelation: "market_insight_sync_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      market_insight_indexes: {
        Row: {
          advances: number
          as_of: string
          ceilings: number
          change: number
          change_pct: number
          created_at: string
          declines: number
          evidence_refs: Json
          floors: number
          foreign_buy_value: number | null
          foreign_net_value: number | null
          foreign_sell_value: number | null
          high: number | null
          index_code: string
          low: number | null
          market_pe: number | null
          matched_volume: number | null
          missing_fields: Json
          open: number | null
          previous_value_change_pct: number | null
          quality_status: string
          reference: number | null
          session_date: string
          source_timestamp: string | null
          sync_run_id: string | null
          traded_value: number | null
          unchanged: number
          value: number
        }
        Insert: {
          advances?: number
          as_of?: string
          ceilings?: number
          change: number
          change_pct: number
          created_at?: string
          declines?: number
          evidence_refs?: Json
          floors?: number
          foreign_buy_value?: number | null
          foreign_net_value?: number | null
          foreign_sell_value?: number | null
          high?: number | null
          index_code: string
          low?: number | null
          market_pe?: number | null
          matched_volume?: number | null
          missing_fields?: Json
          open?: number | null
          previous_value_change_pct?: number | null
          quality_status?: string
          reference?: number | null
          session_date: string
          source_timestamp?: string | null
          sync_run_id?: string | null
          traded_value?: number | null
          unchanged?: number
          value: number
        }
        Update: {
          advances?: number
          as_of?: string
          ceilings?: number
          change?: number
          change_pct?: number
          created_at?: string
          declines?: number
          evidence_refs?: Json
          floors?: number
          foreign_buy_value?: number | null
          foreign_net_value?: number | null
          foreign_sell_value?: number | null
          high?: number | null
          index_code?: string
          low?: number | null
          market_pe?: number | null
          matched_volume?: number | null
          missing_fields?: Json
          open?: number | null
          previous_value_change_pct?: number | null
          quality_status?: string
          reference?: number | null
          session_date?: string
          source_timestamp?: string | null
          sync_run_id?: string | null
          traded_value?: number | null
          unchanged?: number
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "market_insight_indexes_sync_run_id_fkey"
            columns: ["sync_run_id"]
            isOneToOne: false
            referencedRelation: "market_insight_sync_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      market_insight_leaders: {
        Row: {
          as_of: string
          category: string
          change_pct: number | null
          created_at: string
          estimated_index_points: number | null
          evidence_refs: Json
          metric_label: string | null
          metric_value: number | null
          missing_fields: Json
          price: number | null
          quality_status: string
          rank: number
          session_date: string
          source_timestamp: string | null
          sync_run_id: string | null
          ticker: string
        }
        Insert: {
          as_of?: string
          category: string
          change_pct?: number | null
          created_at?: string
          estimated_index_points?: number | null
          evidence_refs?: Json
          metric_label?: string | null
          metric_value?: number | null
          missing_fields?: Json
          price?: number | null
          quality_status?: string
          rank: number
          session_date: string
          source_timestamp?: string | null
          sync_run_id?: string | null
          ticker: string
        }
        Update: {
          as_of?: string
          category?: string
          change_pct?: number | null
          created_at?: string
          estimated_index_points?: number | null
          evidence_refs?: Json
          metric_label?: string | null
          metric_value?: number | null
          missing_fields?: Json
          price?: number | null
          quality_status?: string
          rank?: number
          session_date?: string
          source_timestamp?: string | null
          sync_run_id?: string | null
          ticker?: string
        }
        Relationships: [
          {
            foreignKeyName: "market_insight_leaders_sync_run_id_fkey"
            columns: ["sync_run_id"]
            isOneToOne: false
            referencedRelation: "market_insight_sync_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      market_insight_qeo_ex_vnindex_daily: {
        Row: {
          as_of: string
          base_session_date: string | null
          base_vnindex_value: number | null
          calculation_input_hash: string | null
          calculation_version: string
          created_at: string
          estimated_vnindex_value: number | null
          market_cap_billion: number | null
          pb_market_cap_coverage_pct: number | null
          pb_member_count: number
          pb_mode: string
          pb_total_member_count: number
          pb_ttm: number | null
          pe_market_cap_coverage_pct: number | null
          pe_member_count: number
          pe_mode: string
          pe_total_member_count: number
          pe_ttm: number | null
          provider_breadth_count: number | null
          provider_breadth_difference: number | null
          reference_market_cap_billion: number | null
          retained_member_count: number
          retained_member_hash: string | null
          session_date: string
          source_candidate_count: number
          source_contract_version: number | null
          source_hose_count: number
          source_hose_hash: string | null
          source_market_sync_run_id: string | null
          source_observed_from: string | null
          source_observed_to: string | null
          source_rating_sync_run_id: string | null
          status: string
          unavailable_reason: string | null
          updated_at: string
        }
        Insert: {
          as_of: string
          base_session_date?: string | null
          base_vnindex_value?: number | null
          calculation_input_hash?: string | null
          calculation_version: string
          created_at?: string
          estimated_vnindex_value?: number | null
          market_cap_billion?: number | null
          pb_market_cap_coverage_pct?: number | null
          pb_member_count?: number
          pb_mode: string
          pb_total_member_count?: number
          pb_ttm?: number | null
          pe_market_cap_coverage_pct?: number | null
          pe_member_count?: number
          pe_mode: string
          pe_total_member_count?: number
          pe_ttm?: number | null
          provider_breadth_count?: number | null
          provider_breadth_difference?: number | null
          reference_market_cap_billion?: number | null
          retained_member_count?: number
          retained_member_hash?: string | null
          session_date: string
          source_candidate_count?: number
          source_contract_version?: number | null
          source_hose_count?: number
          source_hose_hash?: string | null
          source_market_sync_run_id?: string | null
          source_observed_from?: string | null
          source_observed_to?: string | null
          source_rating_sync_run_id?: string | null
          status: string
          unavailable_reason?: string | null
          updated_at?: string
        }
        Update: {
          as_of?: string
          base_session_date?: string | null
          base_vnindex_value?: number | null
          calculation_input_hash?: string | null
          calculation_version?: string
          created_at?: string
          estimated_vnindex_value?: number | null
          market_cap_billion?: number | null
          pb_market_cap_coverage_pct?: number | null
          pb_member_count?: number
          pb_mode?: string
          pb_total_member_count?: number
          pb_ttm?: number | null
          pe_market_cap_coverage_pct?: number | null
          pe_member_count?: number
          pe_mode?: string
          pe_total_member_count?: number
          pe_ttm?: number | null
          provider_breadth_count?: number | null
          provider_breadth_difference?: number | null
          reference_market_cap_billion?: number | null
          retained_member_count?: number
          retained_member_hash?: string | null
          session_date?: string
          source_candidate_count?: number
          source_contract_version?: number | null
          source_hose_count?: number
          source_hose_hash?: string | null
          source_market_sync_run_id?: string | null
          source_observed_from?: string | null
          source_observed_to?: string | null
          source_rating_sync_run_id?: string | null
          status?: string
          unavailable_reason?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      market_insight_qeo_ex_vnindex_members: {
        Row: {
          exchange: string
          exclusion_reason: string | null
          fetched_at: string
          included_in_estimate: boolean
          market_cap_billion: number | null
          pb_ttm: number | null
          pe_ttm: number | null
          price: number | null
          price_change_pct: number | null
          reference_market_cap_billion: number | null
          session_date: string
          sync_run_id: string
          ticker: string
        }
        Insert: {
          exchange: string
          exclusion_reason?: string | null
          fetched_at: string
          included_in_estimate: boolean
          market_cap_billion?: number | null
          pb_ttm?: number | null
          pe_ttm?: number | null
          price?: number | null
          price_change_pct?: number | null
          reference_market_cap_billion?: number | null
          session_date: string
          sync_run_id: string
          ticker: string
        }
        Update: {
          exchange?: string
          exclusion_reason?: string | null
          fetched_at?: string
          included_in_estimate?: boolean
          market_cap_billion?: number | null
          pb_ttm?: number | null
          pe_ttm?: number | null
          price?: number | null
          price_change_pct?: number | null
          reference_market_cap_billion?: number | null
          session_date?: string
          sync_run_id?: string
          ticker?: string
        }
        Relationships: [
          {
            foreignKeyName: "market_insight_qeo_ex_vnindex_members_session_date_fkey"
            columns: ["session_date"]
            isOneToOne: false
            referencedRelation: "market_insight_qeo_ex_vnindex_daily"
            referencedColumns: ["session_date"]
          },
        ]
      }
      market_insight_sectors: {
        Row: {
          advances: number
          as_of: string
          average_change_pct: number | null
          close_price: number | null
          created_at: string
          declines: number
          display_name: string
          effort_pct: number | null
          effort_result_state: string | null
          evidence_refs: Json
          ma10_state: string | null
          ma20_state: string | null
          ma50_state: string | null
          missing_fields: Json
          momentum_ratio: number | null
          previous_traded_value: number | null
          quality_status: string
          result_pct: number | null
          rotation_history: Json
          rotation_state: string
          rs_score: number | null
          sector_key: string
          session_date: string
          source_timestamp: string | null
          strength_ratio: number | null
          sync_run_id: string | null
          time_window: string
          traded_value: number | null
          unchanged: number
        }
        Insert: {
          advances?: number
          as_of?: string
          average_change_pct?: number | null
          close_price?: number | null
          created_at?: string
          declines?: number
          display_name: string
          effort_pct?: number | null
          effort_result_state?: string | null
          evidence_refs?: Json
          ma10_state?: string | null
          ma20_state?: string | null
          ma50_state?: string | null
          missing_fields?: Json
          momentum_ratio?: number | null
          previous_traded_value?: number | null
          quality_status?: string
          result_pct?: number | null
          rotation_history?: Json
          rotation_state?: string
          rs_score?: number | null
          sector_key: string
          session_date: string
          source_timestamp?: string | null
          strength_ratio?: number | null
          sync_run_id?: string | null
          time_window?: string
          traded_value?: number | null
          unchanged?: number
        }
        Update: {
          advances?: number
          as_of?: string
          average_change_pct?: number | null
          close_price?: number | null
          created_at?: string
          declines?: number
          display_name?: string
          effort_pct?: number | null
          effort_result_state?: string | null
          evidence_refs?: Json
          ma10_state?: string | null
          ma20_state?: string | null
          ma50_state?: string | null
          missing_fields?: Json
          momentum_ratio?: number | null
          previous_traded_value?: number | null
          quality_status?: string
          result_pct?: number | null
          rotation_history?: Json
          rotation_state?: string
          rs_score?: number | null
          sector_key?: string
          session_date?: string
          source_timestamp?: string | null
          strength_ratio?: number | null
          sync_run_id?: string | null
          time_window?: string
          traded_value?: number | null
          unchanged?: number
        }
        Relationships: [
          {
            foreignKeyName: "market_insight_sectors_sync_run_id_fkey"
            columns: ["sync_run_id"]
            isOneToOne: false
            referencedRelation: "market_insight_sync_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      market_insight_snapshot_staging: {
        Row: {
          category: string
          created_at: string
          normalized_payload: Json
          observed_at: string
          run_id: string
          staging_key: string
        }
        Insert: {
          category: string
          created_at?: string
          normalized_payload: Json
          observed_at?: string
          run_id: string
          staging_key: string
        }
        Update: {
          category?: string
          created_at?: string
          normalized_payload?: Json
          observed_at?: string
          run_id?: string
          staging_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "market_insight_snapshot_staging_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "market_insight_sync_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      market_insight_sync_runs: {
        Row: {
          completed_at: string | null
          contract_version: number
          created_at: string
          endpoint_coverage: Json
          id: string
          payload_checksum: string | null
          published_counts: Json
          quality_status: string
          sanitized_error_code: string | null
          sanitized_error_message: string | null
          session_date: string
          source_observed_at: string | null
          staged_counts: Json
          started_at: string
          status: string
          trigger: string
        }
        Insert: {
          completed_at?: string | null
          contract_version?: number
          created_at?: string
          endpoint_coverage?: Json
          id?: string
          payload_checksum?: string | null
          published_counts?: Json
          quality_status?: string
          sanitized_error_code?: string | null
          sanitized_error_message?: string | null
          session_date: string
          source_observed_at?: string | null
          staged_counts?: Json
          started_at?: string
          status: string
          trigger?: string
        }
        Update: {
          completed_at?: string | null
          contract_version?: number
          created_at?: string
          endpoint_coverage?: Json
          id?: string
          payload_checksum?: string | null
          published_counts?: Json
          quality_status?: string
          sanitized_error_code?: string | null
          sanitized_error_message?: string | null
          session_date?: string
          source_observed_at?: string | null
          staged_counts?: Json
          started_at?: string
          status?: string
          trigger?: string
        }
        Relationships: []
      }
      market_logo_provenance: {
        Row: {
          created_at: string
          logo_kind: string
          logo_path: string
          source: string
          ticker: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          logo_kind: string
          logo_path: string
          source: string
          ticker: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          logo_kind?: string
          logo_path?: string
          source?: string
          ticker?: string
          updated_at?: string
        }
        Relationships: []
      }
      market_realtime_bus: {
        Row: {
          frames: Json
          provider: string
          sequence: number
          source_updated_at: string
          stream: string
          updated_at: string
        }
        Insert: {
          frames?: Json
          provider?: string
          sequence: number
          source_updated_at: string
          stream: string
          updated_at?: string
        }
        Update: {
          frames?: Json
          provider?: string
          sequence?: number
          source_updated_at?: string
          stream?: string
          updated_at?: string
        }
        Relationships: []
      }
      market_trading_sessions: {
        Row: {
          is_trading_day: boolean
          note: string | null
          session_date: string
          source: string
          updated_at: string
        }
        Insert: {
          is_trading_day: boolean
          note?: string | null
          session_date: string
          source: string
          updated_at?: string
        }
        Update: {
          is_trading_day?: boolean
          note?: string | null
          session_date?: string
          source?: string
          updated_at?: string
        }
        Relationships: []
      }
      market_universe_memberships: {
        Row: {
          average_volume_50d: number
          company_name: string | null
          created_at: string
          detail_complete: boolean
          exchange: string | null
          logo_kind: string
          logo_path: string
          market_cap_billion: number
          rank: number
          run_id: string
          sector: string | null
          source_as_of_date: string
          ticker: string
          universe_key: string
        }
        Insert: {
          average_volume_50d: number
          company_name?: string | null
          created_at?: string
          detail_complete?: boolean
          exchange?: string | null
          logo_kind: string
          logo_path: string
          market_cap_billion: number
          rank: number
          run_id: string
          sector?: string | null
          source_as_of_date: string
          ticker: string
          universe_key: string
        }
        Update: {
          average_volume_50d?: number
          company_name?: string | null
          created_at?: string
          detail_complete?: boolean
          exchange?: string | null
          logo_kind?: string
          logo_path?: string
          market_cap_billion?: number
          rank?: number
          run_id?: string
          sector?: string | null
          source_as_of_date?: string
          ticker?: string
          universe_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "market_universe_memberships_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "market_universe_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      market_universe_runs: {
        Row: {
          candidate_count: number
          created_at: string
          error_code: string | null
          error_message: string | null
          id: string
          max_size: number
          min_average_volume_50d: number
          min_market_cap_billion: number
          published_at: string | null
          selected_count: number
          source: string
          source_as_of_date: string
          started_at: string
          status: string
          universe_key: string
        }
        Insert: {
          candidate_count?: number
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          max_size?: number
          min_average_volume_50d: number
          min_market_cap_billion: number
          published_at?: string | null
          selected_count?: number
          source?: string
          source_as_of_date: string
          started_at?: string
          status?: string
          universe_key: string
        }
        Update: {
          candidate_count?: number
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          max_size?: number
          min_average_volume_50d?: number
          min_market_cap_billion?: number
          published_at?: string | null
          selected_count?: number
          source?: string
          source_as_of_date?: string
          started_at?: string
          status?: string
          universe_key?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      stock_notes: {
        Row: {
          content: string
          created_at: string
          ticker: string
          updated_at: string
          user_id: string
        }
        Insert: {
          content?: string
          created_at?: string
          ticker: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          ticker?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      stock_orderbook_snapshots: {
        Row: {
          ceiling_price: number | null
          floor_price: number | null
          foreign_flow: Json | null
          intraday_1m: Json
          latest_price: number | null
          latest_quote: Json
          previous_session_date: string | null
          previous_session_volume: number | null
          put_through: Json | null
          reference_price: number | null
          session_date: string
          symbol: string
          total_volume: number | null
          trades: Json
          trades_truncated: boolean | null
          updated_at: string
        }
        Insert: {
          ceiling_price?: number | null
          floor_price?: number | null
          foreign_flow?: Json | null
          intraday_1m?: Json
          latest_price?: number | null
          latest_quote?: Json
          previous_session_date?: string | null
          previous_session_volume?: number | null
          put_through?: Json | null
          reference_price?: number | null
          session_date?: string
          symbol: string
          total_volume?: number | null
          trades?: Json
          trades_truncated?: boolean | null
          updated_at?: string
        }
        Update: {
          ceiling_price?: number | null
          floor_price?: number | null
          foreign_flow?: Json | null
          intraday_1m?: Json
          latest_price?: number | null
          latest_quote?: Json
          previous_session_date?: string | null
          previous_session_volume?: number | null
          put_through?: Json | null
          reference_price?: number | null
          session_date?: string
          symbol?: string
          total_volume?: number | null
          trades?: Json
          trades_truncated?: boolean | null
          updated_at?: string
        }
        Relationships: []
      }
      system_job_runs: {
        Row: {
          actor_user_id: string | null
          created_at: string
          duration_ms: number | null
          error_code: string | null
          error_message: string | null
          finished_at: string | null
          id: string
          job_key: string
          provider: string
          provider_run_id: string | null
          started_at: string
          status: string
          summary: Json
          trigger: string
        }
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          duration_ms?: number | null
          error_code?: string | null
          error_message?: string | null
          finished_at?: string | null
          id?: string
          job_key: string
          provider: string
          provider_run_id?: string | null
          started_at?: string
          status: string
          summary?: Json
          trigger: string
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          duration_ms?: number | null
          error_code?: string | null
          error_message?: string | null
          finished_at?: string | null
          id?: string
          job_key?: string
          provider?: string
          provider_run_id?: string | null
          started_at?: string
          status?: string
          summary?: Json
          trigger?: string
        }
        Relationships: []
      }
      system_settings: {
        Row: {
          change_reason: string
          created_at: string
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
          version: number
        }
        Insert: {
          change_reason: string
          created_at?: string
          key: string
          updated_at?: string
          updated_by?: string | null
          value: Json
          version?: number
        }
        Update: {
          change_reason?: string
          created_at?: string
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
          version?: number
        }
        Relationships: []
      }
      user_features: {
        Row: {
          config: Json
          created_at: string
          enabled: boolean
          feature_key: string
          updated_at: string
          user_id: string
        }
        Insert: {
          config?: Json
          created_at?: string
          enabled?: boolean
          feature_key: string
          updated_at?: string
          user_id: string
        }
        Update: {
          config?: Json
          created_at?: string
          enabled?: boolean
          feature_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_preferences: {
        Row: {
          compact_board: boolean
          created_at: string
          default_page: string
          settings: Json
          sound_enabled: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          compact_board?: boolean
          created_at?: string
          default_page?: string
          settings?: Json
          sound_enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          compact_board?: boolean
          created_at?: string
          default_page?: string
          settings?: Json
          sound_enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      watchlist_items: {
        Row: {
          alert_price_above: number | null
          alert_price_below: number | null
          created_at: string
          id: string
          note: string | null
          sort_order: number
          tags: string[]
          ticker: string
          updated_at: string
          user_id: string
          watchlist_id: string
        }
        Insert: {
          alert_price_above?: number | null
          alert_price_below?: number | null
          created_at?: string
          id?: string
          note?: string | null
          sort_order?: number
          tags?: string[]
          ticker: string
          updated_at?: string
          user_id: string
          watchlist_id: string
        }
        Update: {
          alert_price_above?: number | null
          alert_price_below?: number | null
          created_at?: string
          id?: string
          note?: string | null
          sort_order?: number
          tags?: string[]
          ticker?: string
          updated_at?: string
          user_id?: string
          watchlist_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "watchlist_items_watchlist_id_user_id_fkey"
            columns: ["watchlist_id", "user_id"]
            isOneToOne: false
            referencedRelation: "watchlists"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      watchlists: {
        Row: {
          created_at: string
          emoji: string | null
          id: string
          is_default: boolean
          name: string
          sort_order: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          emoji?: string | null
          id?: string
          is_default?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string | null
          id?: string
          is_default?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      backfill_market_insight_qeo_ex_vnindex_prefix: {
        Args: {
          p_anchor: string
          p_dry_run?: boolean
          p_expected_anchor_hash: string
          p_start: string
        }
        Returns: Json
      }
      claim_market_ai_conclusion: {
        Args: {
          p_as_of: string
          p_evidence_hash: string
          p_evidence_manifest: Json
          p_policy_version: string
          p_prompt_version: string
          p_schema_version: string
          p_session_date: string
          p_snapshot_id: string
        }
        Returns: {
          attempt_count: number
          claim_token: string
          id: string
          status: string
        }[]
      }
      complete_market_ai_conclusion: {
        Args: {
          p_claim_token: string
          p_cost: number
          p_error_code: string
          p_id: string
          p_input_tokens: number
          p_manifest: Json
          p_model: string
          p_output_tokens: number
          p_payload: Json
          p_posture: string
          p_status: string
        }
        Returns: boolean
      }
      dispatch_market_ai_conclusion: {
        Args: { p_mode: string; p_session_date?: string }
        Returns: number
      }
      mark_market_ai_completion_unknown: {
        Args: { p_claim_token: string; p_error_code?: string; p_id: string }
        Returns: boolean
      }
      publish_kfsp_rating_snapshot: {
        Args: { p_minimum_rows?: number; p_sync_run_id: string }
        Returns: number
      }
      publish_market_insight_qeo_ex_vnindex_estimate: {
        Args: { p_payload: Json }
        Returns: Json
      }
      publish_market_insight_snapshot: {
        Args: { p_sync_run_id: string }
        Returns: Json
      }
      publish_market_insight_snapshot_v2: {
        Args: { p_sync_run_id: string }
        Returns: Json
      }
      qeo_begin_kfsp_manual_lifecycle: {
        Args: { p_job_key: string; p_request_id: string; p_sync_run_id: string }
        Returns: Json
      }
      qeo_board_frame_asof: {
        Args: { p_field: string; p_frame: Json }
        Returns: string
      }
      qeo_capture_market_board_minute: { Args: never; Returns: undefined }
      qeo_current_market_universe: {
        Args: { p_universe_key?: string }
        Returns: Json
      }
      qeo_dispatch_kfsp_job: {
        Args: {
          p_actor_user_id?: string
          p_force?: boolean
          p_job_key: string
          p_max_duration_minutes?: number
          p_reason: string
          p_request_id: string
          p_requested_by?: string
          p_tickers?: string[]
        }
        Returns: {
          dispatched_at: string
          duplicate: boolean
          job_key: string
          net_request_id: number
          request_id: string
          status: string
          sync_run_id: string
          system_job_run_id: string
        }[]
      }
      qeo_finalize_kfsp_manual_lifecycle: {
        Args: {
          p_error_code?: string
          p_error_message?: string
          p_job_key: string
          p_request_id: string
          p_success: boolean
          p_summary?: Json
        }
        Returns: Json
      }
      qeo_get_kfsp_credentials: { Args: never; Returns: Json }
      qeo_get_kfsp_provider_token_cache: { Args: never; Returns: Json }
      qeo_get_market_close_sync_secret: { Args: never; Returns: string }
      qeo_prune_noncanonical_orderbook_snapshots: {
        Args: { p_run_id: string }
        Returns: number
      }
      qeo_publish_market_universe_run: {
        Args: { p_run_id: string }
        Returns: Json
      }
      qeo_select_market_universe_candidates: {
        Args: {
          p_max_size?: number
          p_min_average_volume_50d: number
          p_min_market_cap_billion: number
          p_source_date: string
        }
        Returns: {
          activity_observation_days: number
          activity_positive_days: number
          as_of_date: string
          average_volume_50_sessions: number
          company_name: string
          eligible_candidate_count: number
          exchange: string
          market_cap_billion: number
          sector: string
          ticker: string
        }[]
      }
      qeo_set_kfsp_provider_token_cache: {
        Args: { p_access_token: string; p_expires_at: string }
        Returns: undefined
      }
      qeo_trigger_market_snapshot_bootstrap: { Args: never; Returns: number }
      qeo_trigger_market_universe_monthly: { Args: never; Returns: number }
      qeo_verify_eod_scheduler_secret: {
        Args: { p_secret: string }
        Returns: boolean
      }
      qeo_verify_market_ai_dispatch_secret: {
        Args: { p_secret: string }
        Returns: boolean
      }
      start_market_ai_conclusion_model: {
        Args: { p_claim_token: string; p_id: string }
        Returns: boolean
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

