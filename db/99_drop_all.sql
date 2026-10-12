-- ============================================================================
-- Insurance Claim Management System - Clean Drop Script
-- Drops all views, triggers, functions, tables, and sequences with CASCADE
-- ============================================================================

-- Drop views if they exist
DROP VIEW IF EXISTS v_fraud_scoring CASCADE;
DROP VIEW IF EXISTS v_stage_duration_analysis CASCADE;
DROP VIEW IF EXISTS v_claim_turnaround_sla CASCADE;
DROP VIEW IF EXISTS v_claims_exceeding_coverage CASCADE;
DROP VIEW IF EXISTS v_expired_policy_claims CASCADE;
DROP VIEW IF EXISTS v_investigation_vs_decision CASCADE;
DROP VIEW IF EXISTS v_claims_pending_documents CASCADE;
DROP VIEW IF EXISTS v_premium_collection CASCADE;
DROP VIEW IF EXISTS v_agent_performance CASCADE;
DROP VIEW IF EXISTS v_rejected_claim_analysis CASCADE;
DROP VIEW IF EXISTS v_claim_eligibility CASCADE;
DROP VIEW IF EXISTS v_policy_status_derived CASCADE;

-- Drop report functions
DROP FUNCTION IF EXISTS fn_claims_awaiting_inspection(INT) CASCADE;
DROP FUNCTION IF EXISTS refresh_policy_status() CASCADE;

-- Drop trigger functions
DROP FUNCTION IF EXISTS fn_log_claim_status_change() CASCADE;
DROP FUNCTION IF EXISTS fn_check_assessment_estimate_match() CASCADE;
DROP FUNCTION IF EXISTS fn_check_beneficiary_shares() CASCADE;
DROP FUNCTION IF EXISTS fn_check_claim_filed_date() CASCADE;
DROP FUNCTION IF EXISTS fn_check_assessment_claim_match() CASCADE;
DROP FUNCTION IF EXISTS fn_check_decision_investigation_closed() CASCADE;
DROP FUNCTION IF EXISTS fn_check_payment_decision() CASCADE;
DROP FUNCTION IF EXISTS fn_check_rejection_decision() CASCADE;
DROP FUNCTION IF EXISTS fn_check_payment_amount() CASCADE;
DROP FUNCTION IF EXISTS fn_sync_claim_status_document() CASCADE;
DROP FUNCTION IF EXISTS fn_sync_claim_status_inspection() CASCADE;
DROP FUNCTION IF EXISTS fn_sync_claim_status_investigation() CASCADE;
DROP FUNCTION IF EXISTS fn_sync_claim_status_assessment() CASCADE;
DROP FUNCTION IF EXISTS fn_sync_claim_status_decision() CASCADE;
DROP FUNCTION IF EXISTS fn_sync_claim_status_payment() CASCADE;

-- Drop Phase 2 tables first
DROP TABLE IF EXISTS app_user CASCADE;
DROP TABLE IF EXISTS repair_estimate CASCADE;
DROP TABLE IF EXISTS service_provider CASCADE;
DROP TABLE IF EXISTS claim_status_history CASCADE;

-- Drop all 17 tables in reverse dependency order
DROP TABLE IF EXISTS rejection CASCADE;
DROP TABLE IF EXISTS payment CASCADE;
DROP TABLE IF EXISTS decision CASCADE;
DROP TABLE IF EXISTS assessment CASCADE;
DROP TABLE IF EXISTS investigation CASCADE;
DROP TABLE IF EXISTS inspection CASCADE;
DROP TABLE IF EXISTS document CASCADE;
DROP TABLE IF EXISTS claim CASCADE;
DROP TABLE IF EXISTS incident CASCADE;
DROP TABLE IF EXISTS asset CASCADE;
DROP TABLE IF EXISTS premium_payment CASCADE;
DROP TABLE IF EXISTS beneficiary CASCADE;
DROP TABLE IF EXISTS policy CASCADE;
DROP TABLE IF EXISTS policy_type CASCADE;
DROP TABLE IF EXISTS employee CASCADE;
DROP TABLE IF EXISTS agent CASCADE;
DROP TABLE IF EXISTS customer CASCADE;

-- Drop custom sequences
DROP SEQUENCE IF EXISTS policy_no_seq CASCADE;
