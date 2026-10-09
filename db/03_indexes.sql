-- ============================================================================
-- Insurance Claim Management System - 03_indexes.sql
-- B-Tree indexes on every foreign key column and high-cardinality filter columns
-- Each index is annotated with a one-line comment explaining which query it serves
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Foreign Key Indexes
-- ----------------------------------------------------------------------------

-- Serves customer policy lookup and customer history in GET /customers/{id}
CREATE INDEX idx_policy_customer_id ON policy(customer_id);

-- Serves agent sales aggregation and commission reports in v_agent_performance
CREATE INDEX idx_policy_agent_id ON policy(agent_id);

-- Serves policy portfolio distribution by policy category in v_premium_collection
CREATE INDEX idx_policy_type_id ON policy(type_id);

-- Serves beneficiary lookup and allocation sum validation trigger T1
CREATE INDEX idx_beneficiary_policy_no ON beneficiary(policy_no);

-- Serves policy premium installment ledger lookups and payment history
CREATE INDEX idx_premium_payment_policy_no ON premium_payment(policy_no);

-- Serves insured asset catalog queries and claim-to-policy resolution
CREATE INDEX idx_asset_policy_no ON asset(policy_no);

-- Serves incident history queries for a given asset and accident reporting
CREATE INDEX idx_incident_asset_id ON incident(asset_id);

-- Serves claim-to-incident linkage and eligibility validation path in v_claim_eligibility
CREATE INDEX idx_claim_incident_id ON claim(incident_id);

-- Serves adjuster/officer workload allocation and performance queries in v_rejected_claim_analysis
CREATE INDEX idx_claim_employee_id ON claim(employee_id);

-- Serves document retrieval for claim verification timeline in GET /claims/{id}
CREATE INDEX idx_document_claim_id ON document(claim_id);

-- Serves audit trails tracking which employee verified claim evidentiary documents
CREATE INDEX idx_document_verified_by ON document(verified_by);

-- Serves loss adjustment inspection retrieval in claims workflow and assessment checks
CREATE INDEX idx_inspection_claim_id ON inspection(claim_id);

-- Serves inspection workload reporting and employee performance tracking
CREATE INDEX idx_inspection_employee_id ON inspection(employee_id);

-- Serves fraud investigation tracking and open-investigation checks in trigger T4
CREATE INDEX idx_investigation_claim_id ON investigation(claim_id);

-- Serves loss assessment lookup for an inspection in claims adjudication
CREATE INDEX idx_assessment_inspection_id ON assessment(inspection_id);

-- Serves linking fraud investigations to quantified assessments in trigger T3
CREATE INDEX idx_assessment_investigation_id ON assessment(investigation_id);

-- Serves decision-to-assessment joins in payment eligibility and adjudication workflow
CREATE INDEX idx_decision_assessment_id ON decision(assessment_id);

-- Serves payment disbursement lookup by decision and payout validation in trigger T5/T6
CREATE INDEX idx_payment_decision_id ON payment(decision_id);

-- Serves repudiation lookup by decision and rejection analysis in v_rejected_claim_analysis
CREATE INDEX idx_rejection_decision_id ON rejection(decision_id);

-- ----------------------------------------------------------------------------
-- Workflow & High-Frequency Filter Column Indexes
-- ----------------------------------------------------------------------------

-- Serves claim dashboard filtering by lifecycle state and pending status queries
CREATE INDEX idx_claim_status ON claim(status);

-- Serves time-window claim filing lookups and SLA aging calculations in fn_claims_awaiting_inspection
CREATE INDEX idx_claim_filed_date ON claim(filed_date);

-- Serves active policy status filtering and expired policy scans in refresh_policy_status()
CREATE INDEX idx_policy_status ON policy(status);

-- Serves policy expiration date checks and validity boundaries in v_claim_eligibility
CREATE INDEX idx_policy_end_date ON policy(end_date);

-- Serves monthly and yearly premium revenue rollups and trends in v_premium_collection
CREATE INDEX idx_premium_payment_payment_date ON premium_payment(payment_date);
