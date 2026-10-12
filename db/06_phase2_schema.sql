-- ============================================================================
-- Insurance Claim Management System - 06_phase2_schema.sql
-- Phase 2 Advanced Enterprise Architecture:
-- 1. Audit Trail: claim_status_history with automatic PL/pgSQL status logging
-- 2. Motor Network: service_provider (garages) and repair_estimate linked to assessment
-- 3. Security & RBAC: app_user table with role-based access control
-- 4. Analytical Views: v_claim_turnaround_sla, v_stage_duration_analysis, v_fraud_scoring
-- 5. Phase 2 Indexes & Seed Data Backfill
-- ============================================================================

-- ============================================================================
-- SECTION 1: AUDIT TRAIL (claim_status_history & Trigger)
-- ============================================================================

-- Table: claim_status_history
-- Captures chronological state transitions across the claim lifecycle.
-- Enforces referential integrity to claim and employee (handler).
CREATE TABLE IF NOT EXISTS claim_status_history (
    history_id SERIAL PRIMARY KEY,
    claim_id INT NOT NULL REFERENCES claim(claim_id) ON DELETE CASCADE,
    old_status VARCHAR(30) NULL,
    new_status VARCHAR(30) NOT NULL,
    changed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    changed_by INT NULL REFERENCES employee(employee_id) ON DELETE SET NULL,
    remarks TEXT NULL
);

COMMENT ON TABLE claim_status_history IS 'Phase 2: Comprehensive audit log tracking claim lifecycle status transitions';
COMMENT ON COLUMN claim_status_history.old_status IS 'Previous status (NULL upon initial claim filing)';
COMMENT ON COLUMN claim_status_history.new_status IS 'Target status after transition';
COMMENT ON COLUMN claim_status_history.changed_at IS 'Timestamp when the status transition occurred';
COMMENT ON COLUMN claim_status_history.changed_by IS 'Employee who triggered the change (or NULL if system-generated)';

-- Trigger Function: fn_log_claim_status_change
-- Automatically logs transitions whenever a claim is filed or its status changes.
CREATE OR REPLACE FUNCTION fn_log_claim_status_change()
RETURNS TRIGGER AS $$
BEGIN
    IF (TG_OP = 'INSERT') THEN
        INSERT INTO claim_status_history (
            claim_id,
            old_status,
            new_status,
            changed_at,
            changed_by,
            remarks
        ) VALUES (
            NEW.claim_id,
            NULL,
            NEW.status,
            CURRENT_TIMESTAMP,
            NEW.employee_id,
            'Initial claim submission'
        );
    ELSIF (TG_OP = 'UPDATE') THEN
        IF (OLD.status IS DISTINCT FROM NEW.status) THEN
            INSERT INTO claim_status_history (
                claim_id,
                old_status,
                new_status,
                changed_at,
                changed_by,
                remarks
            ) VALUES (
                NEW.claim_id,
                OLD.status,
                NEW.status,
                CURRENT_TIMESTAMP,
                NEW.employee_id,
                CONCAT('Workflow status transition from ', OLD.status, ' to ', NEW.status)
            );
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_log_claim_status_change ON claim;
CREATE TRIGGER trg_log_claim_status_change
AFTER INSERT OR UPDATE OF status ON claim
FOR EACH ROW
EXECUTE FUNCTION fn_log_claim_status_change();


-- ============================================================================
-- SECTION 2: MOTOR NETWORK (service_provider & repair_estimate)
-- ============================================================================

-- Table: service_provider
-- Authorized network repair facilities, garages, and medical centers.
CREATE TABLE IF NOT EXISTS service_provider (
    provider_id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    provider_type VARCHAR(50) NOT NULL,
    license_no VARCHAR(50) NOT NULL UNIQUE,
    city VARCHAR(100) NOT NULL,
    contact VARCHAR(50) NOT NULL,
    is_network_partner BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT chk_provider_type CHECK (provider_type IN ('GARAGE', 'HOSPITAL', 'DIAGNOSTIC_CENTER', 'CONTRACTOR'))
);

COMMENT ON TABLE service_provider IS 'Phase 2: Authorized network repairers, garages, and medical service centers';
COMMENT ON COLUMN service_provider.is_network_partner IS 'Cashless settlement eligibility flag';

-- Table: repair_estimate
-- Itemized repair quotes submitted by service providers for motor/property claims.
CREATE TABLE IF NOT EXISTS repair_estimate (
    estimate_id SERIAL PRIMARY KEY,
    claim_id INT NOT NULL REFERENCES claim(claim_id) ON DELETE CASCADE,
    provider_id INT NOT NULL REFERENCES service_provider(provider_id) ON DELETE RESTRICT,
    parts_cost NUMERIC(12,2) NOT NULL,
    labor_cost NUMERIC(12,2) NOT NULL,
    total_estimate NUMERIC(12,2) GENERATED ALWAYS AS (parts_cost + labor_cost) STORED,
    estimate_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status VARCHAR(20) NOT NULL DEFAULT 'SUBMITTED',
    CONSTRAINT chk_parts_cost CHECK (parts_cost >= 0),
    CONSTRAINT chk_labor_cost CHECK (labor_cost >= 0),
    CONSTRAINT chk_estimate_status CHECK (status IN ('SUBMITTED', 'APPROVED', 'REJECTED', 'ADJUSTED'))
);

COMMENT ON TABLE repair_estimate IS 'Phase 2: Formal repair quotation for damaged vehicle/asset itemizing parts and labor';

-- Link: assessment -> repair_estimate (optional link for motor claims)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'assessment' AND column_name = 'estimate_id'
    ) THEN
        ALTER TABLE assessment ADD COLUMN estimate_id INT NULL REFERENCES repair_estimate(estimate_id) ON DELETE RESTRICT;
        COMMENT ON COLUMN assessment.estimate_id IS 'Phase 2: Associated garage/service provider repair estimate';
    END IF;
END $$;

-- Trigger Function: fn_check_assessment_estimate_match
-- Business Rule: If assessment.estimate_id is provided, it must belong to the exact same claim
-- as the assessment's inspection, and assessed_amount must not exceed the total estimate.
CREATE OR REPLACE FUNCTION fn_check_assessment_estimate_match()
RETURNS TRIGGER AS $$
DECLARE
    v_inspection_claim_id INT;
    v_estimate_claim_id INT;
    v_total_estimate NUMERIC(12,2);
BEGIN
    IF NEW.estimate_id IS NOT NULL THEN
        SELECT claim_id INTO v_inspection_claim_id
        FROM inspection
        WHERE inspection_id = NEW.inspection_id;

        SELECT claim_id, total_estimate INTO v_estimate_claim_id, v_total_estimate
        FROM repair_estimate
        WHERE estimate_id = NEW.estimate_id;

        IF v_estimate_claim_id IS NULL THEN
            RAISE EXCEPTION 'Repair estimate ID % does not exist.', NEW.estimate_id;
        END IF;

        IF v_inspection_claim_id <> v_estimate_claim_id THEN
            RAISE EXCEPTION 'Repair Estimate ID % (belongs to Claim %) does not match Assessment Inspection Claim ID %',
                NEW.estimate_id, v_estimate_claim_id, v_inspection_claim_id;
        END IF;

        IF NEW.assessed_amount > v_total_estimate THEN
            RAISE EXCEPTION 'Assessed amount (%) cannot exceed the authorized repair estimate total (%) for Estimate ID %',
                NEW.assessed_amount, v_total_estimate, NEW.estimate_id;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_check_assessment_estimate_match ON assessment;
CREATE TRIGGER trg_check_assessment_estimate_match
BEFORE INSERT OR UPDATE ON assessment
FOR EACH ROW
EXECUTE FUNCTION fn_check_assessment_estimate_match();


-- ============================================================================
-- SECTION 3: ROLE-BASED ACCESS CONTROL (app_user)
-- ============================================================================

-- Table: app_user
-- Secure user authentication table supporting Customer, Agent, Claims Officer, and Manager roles.
CREATE TABLE IF NOT EXISTS app_user (
    user_id SERIAL PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(30) NOT NULL,
    customer_id INT NULL REFERENCES customer(customer_id) ON DELETE CASCADE,
    agent_id INT NULL REFERENCES agent(agent_id) ON DELETE CASCADE,
    employee_id INT NULL REFERENCES employee(employee_id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_app_user_role CHECK (role IN ('CUSTOMER', 'AGENT', 'CLAIMS_OFFICER', 'MANAGER')),
    CONSTRAINT chk_app_user_reference CHECK (
        (role = 'CUSTOMER' AND customer_id IS NOT NULL) OR
        (role = 'AGENT' AND agent_id IS NOT NULL) OR
        (role IN ('CLAIMS_OFFICER', 'MANAGER') AND employee_id IS NOT NULL)
    )
);

COMMENT ON TABLE app_user IS 'Phase 2: Authenticated platform users mapped to respective stakeholder domains';


-- ============================================================================
-- SECTION 4: ADVANCED ANALYTICAL VIEWS
-- ============================================================================

-- ----------------------------------------------------------------------------
-- SLA View 1: v_claim_turnaround_sla
-- Measures milestone durations across the claim lifecycle against target SLAs:
-- - Filing to Inspection: Target <= 7 days
-- - Inspection to Assessment: Target <= 5 days
-- - Assessment to Decision: Target <= 3 days
-- - Decision to Payment: Target <= 7 days
-- - Overall Settlement: Target <= 30 days
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_claim_turnaround_sla AS
WITH claim_milestones AS (
    SELECT 
        c.claim_id,
        c.filed_date,
        c.claimed_amount,
        c.status AS claim_status,
        c.employee_id,
        e.name AS handler_name,
        e.branch AS handler_branch,
        -- Milestone Dates
        MIN(insp.inspection_date) AS first_inspection_date,
        MIN(asm.assessment_date) AS assessment_date,
        d.decision_date,
        d.outcome AS decision_outcome,
        p.payment_date,
        p.amount_paid
    FROM claim c
    JOIN employee e ON c.employee_id = e.employee_id
    LEFT JOIN inspection insp ON c.claim_id = insp.claim_id
    LEFT JOIN assessment asm ON insp.inspection_id = asm.inspection_id
    LEFT JOIN decision d ON asm.assessment_id = d.assessment_id
    LEFT JOIN payment p ON d.decision_id = p.decision_id
    GROUP BY c.claim_id, c.filed_date, c.claimed_amount, c.status, c.employee_id, e.name, e.branch, d.decision_date, d.outcome, p.payment_date, p.amount_paid
)
SELECT 
    cm.claim_id,
    cm.filed_date,
    cm.claimed_amount,
    cm.claim_status,
    cm.handler_name,
    cm.handler_branch,
    cm.first_inspection_date,
    cm.assessment_date,
    cm.decision_date,
    cm.decision_outcome,
    cm.payment_date,
    cm.amount_paid,
    -- Duration metrics in days
    COALESCE(cm.first_inspection_date - cm.filed_date, CURRENT_DATE - cm.filed_date) AS days_filing_to_inspection,
    CASE 
        WHEN cm.assessment_date IS NOT NULL AND cm.first_inspection_date IS NOT NULL 
        THEN (cm.assessment_date - cm.first_inspection_date)
        ELSE NULL 
    END AS days_inspection_to_assessment,
    CASE 
        WHEN cm.decision_date IS NOT NULL AND cm.assessment_date IS NOT NULL 
        THEN (cm.decision_date - cm.assessment_date)
        ELSE NULL 
    END AS days_assessment_to_decision,
    CASE 
        WHEN cm.payment_date IS NOT NULL AND cm.decision_date IS NOT NULL 
        THEN (cm.payment_date - cm.decision_date)
        ELSE NULL 
    END AS days_decision_to_payment,
    COALESCE(cm.payment_date - cm.filed_date, CURRENT_DATE - cm.filed_date) AS total_lifecycle_days,
    -- SLA Breach Indicators
    CASE 
        WHEN cm.first_inspection_date IS NULL AND (CURRENT_DATE - cm.filed_date) > 7 THEN TRUE
        WHEN cm.first_inspection_date IS NOT NULL AND (cm.first_inspection_date - cm.filed_date) > 7 THEN TRUE
        ELSE FALSE 
    END AS inspection_sla_breached,
    CASE 
        WHEN cm.decision_date IS NOT NULL AND (cm.decision_date - cm.assessment_date) > 3 THEN TRUE
        ELSE FALSE 
    END AS decision_sla_breached,
    CASE 
        WHEN cm.payment_date IS NOT NULL AND (cm.payment_date - cm.filed_date) > 30 THEN TRUE
        WHEN cm.payment_date IS NULL AND (CURRENT_DATE - cm.filed_date) > 30 AND cm.claim_status NOT IN ('REJECTED') THEN TRUE
        ELSE FALSE 
    END AS settlement_sla_breached,
    -- Overall SLA Status
    CASE 
        WHEN (cm.first_inspection_date IS NOT NULL AND (cm.first_inspection_date - cm.filed_date) > 7)
          OR (cm.payment_date IS NOT NULL AND (cm.payment_date - cm.filed_date) > 30)
          OR (cm.payment_date IS NULL AND (CURRENT_DATE - cm.filed_date) > 30 AND cm.claim_status NOT IN ('REJECTED'))
        THEN 'BREACHED'
        WHEN (CURRENT_DATE - cm.filed_date) >= 20 AND cm.claim_status NOT IN ('SETTLED', 'REJECTED')
        THEN 'AT_RISK'
        ELSE 'WITHIN_SLA'
    END AS sla_status
FROM claim_milestones cm;

COMMENT ON VIEW v_claim_turnaround_sla IS 'Phase 2: Comprehensive turnaround times and SLA breach detection across claim stages';


-- ----------------------------------------------------------------------------
-- SLA View 2: v_stage_duration_analysis
-- Aggregates turnaround performance and averages by claim handling status.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_stage_duration_analysis AS
WITH status_intervals AS (
    SELECT 
        h.claim_id,
        h.old_status,
        h.new_status,
        h.changed_at,
        LEAD(h.changed_at) OVER (PARTITION BY h.claim_id ORDER BY h.changed_at, h.history_id) AS next_changed_at
    FROM claim_status_history h
)
SELECT 
    new_status AS workflow_stage,
    COUNT(*) AS transition_count,
    ROUND(AVG(EXTRACT(EPOCH FROM (COALESCE(next_changed_at, CURRENT_TIMESTAMP) - changed_at)) / 86400)::NUMERIC, 2) AS avg_duration_days,
    ROUND(MIN(EXTRACT(EPOCH FROM (COALESCE(next_changed_at, CURRENT_TIMESTAMP) - changed_at)) / 86400)::NUMERIC, 2) AS min_duration_days,
    ROUND(MAX(EXTRACT(EPOCH FROM (COALESCE(next_changed_at, CURRENT_TIMESTAMP) - changed_at)) / 86400)::NUMERIC, 2) AS max_duration_days
FROM status_intervals
GROUP BY new_status
ORDER BY avg_duration_days DESC;

COMMENT ON VIEW v_stage_duration_analysis IS 'Phase 2: Statistical duration spent by claims across lifecycle workflow stages';


-- ----------------------------------------------------------------------------
-- Fraud Scoring View: v_fraud_scoring
-- Multi-variable quantitative fraud index (0 to 100) combining:
-- 1. Inception proximity (incident within 30 days of policy issuance): +30
-- 2. High severity ratio (claimed amount >= 85% of sum insured): +25
-- 3. Repeat claimant frequency (>= 2 claims in past 365 days): +25
-- 4. Document anomalies (unverified or rejected documents): +15
-- 5. Excess coverage claim: +20
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_fraud_scoring AS
WITH customer_claim_frequency AS (
    SELECT 
        p_sub.customer_id,
        c_sub.claim_id,
        COUNT(c_past.claim_id) AS past_claims_1yr
    FROM claim c_sub
    JOIN incident i_sub ON c_sub.incident_id = i_sub.incident_id
    JOIN asset a_sub ON i_sub.asset_id = a_sub.asset_id
    JOIN policy p_sub ON a_sub.policy_no = p_sub.policy_no
    LEFT JOIN (
        claim c_past
        JOIN incident i_past ON c_past.incident_id = i_past.incident_id
        JOIN asset a_past ON i_past.asset_id = a_past.asset_id
        JOIN policy p_past ON a_past.policy_no = p_past.policy_no
    ) ON p_sub.customer_id = p_past.customer_id 
     AND c_past.claim_id <> c_sub.claim_id 
     AND c_past.filed_date BETWEEN (c_sub.filed_date - INTERVAL '365 days') AND c_sub.filed_date
    GROUP BY p_sub.customer_id, c_sub.claim_id
),
doc_irregularities AS (
    SELECT 
        claim_id,
        COUNT(CASE WHEN verification_status = 'REJECTED' THEN 1 END) AS rejected_doc_count,
        COUNT(CASE WHEN verification_status = 'PENDING' THEN 1 END) AS pending_doc_count
    FROM document
    GROUP BY claim_id
)
SELECT 
    c.claim_id,
    c.filed_date,
    c.claimed_amount,
    c.status AS claim_status,
    p.policy_no,
    p.sum_insured,
    p.start_date AS policy_start_date,
    i.incident_date,
    (i.incident_date - p.start_date) AS days_since_policy_start,
    ROUND((c.claimed_amount / p.sum_insured * 100), 2) AS claimed_to_sum_insured_pct,
    COALESCE(ccf.past_claims_1yr, 0) AS repeat_claims_1yr,
    COALESCE(di.rejected_doc_count, 0) AS rejected_docs,
    COALESCE(di.pending_doc_count, 0) AS pending_docs,
    -- Individual Risk Flag Points
    CASE WHEN (i.incident_date - p.start_date) <= 30 THEN 30 ELSE 0 END AS pts_early_loss,
    CASE WHEN (c.claimed_amount / p.sum_insured) >= 0.85 THEN 25 ELSE 0 END AS pts_high_severity,
    CASE WHEN COALESCE(ccf.past_claims_1yr, 0) >= 2 THEN 25 ELSE 0 END AS pts_frequency,
    CASE WHEN COALESCE(di.rejected_doc_count, 0) > 0 THEN 15 ELSE 0 END AS pts_doc_anomaly,
    CASE WHEN c.claimed_amount > p.sum_insured THEN 20 ELSE 0 END AS pts_coverage_exceeded,
    -- Composite Risk Score (bounded at 100)
    LEAST(100, (
        CASE WHEN (i.incident_date - p.start_date) <= 30 THEN 30 ELSE 0 END +
        CASE WHEN (c.claimed_amount / p.sum_insured) >= 0.85 THEN 25 ELSE 0 END +
        CASE WHEN COALESCE(ccf.past_claims_1yr, 0) >= 2 THEN 25 ELSE 0 END +
        CASE WHEN COALESCE(di.rejected_doc_count, 0) > 0 THEN 15 ELSE 0 END +
        CASE WHEN c.claimed_amount > p.sum_insured THEN 20 ELSE 0 END
    )) AS fraud_risk_score,
    -- Risk Tier Categorization
    CASE 
        WHEN (
            CASE WHEN (i.incident_date - p.start_date) <= 30 THEN 30 ELSE 0 END +
            CASE WHEN (c.claimed_amount / p.sum_insured) >= 0.85 THEN 25 ELSE 0 END +
            CASE WHEN COALESCE(ccf.past_claims_1yr, 0) >= 2 THEN 25 ELSE 0 END +
            CASE WHEN COALESCE(di.rejected_doc_count, 0) > 0 THEN 15 ELSE 0 END +
            CASE WHEN c.claimed_amount > p.sum_insured THEN 20 ELSE 0 END
        ) >= 75 THEN 'CRITICAL'
        WHEN (
            CASE WHEN (i.incident_date - p.start_date) <= 30 THEN 30 ELSE 0 END +
            CASE WHEN (c.claimed_amount / p.sum_insured) >= 0.85 THEN 25 ELSE 0 END +
            CASE WHEN COALESCE(ccf.past_claims_1yr, 0) >= 2 THEN 25 ELSE 0 END +
            CASE WHEN COALESCE(di.rejected_doc_count, 0) > 0 THEN 15 ELSE 0 END +
            CASE WHEN c.claimed_amount > p.sum_insured THEN 20 ELSE 0 END
        ) >= 50 THEN 'HIGH'
        WHEN (
            CASE WHEN (i.incident_date - p.start_date) <= 30 THEN 30 ELSE 0 END +
            CASE WHEN (c.claimed_amount / p.sum_insured) >= 0.85 THEN 25 ELSE 0 END +
            CASE WHEN COALESCE(ccf.past_claims_1yr, 0) >= 2 THEN 25 ELSE 0 END +
            CASE WHEN COALESCE(di.rejected_doc_count, 0) > 0 THEN 15 ELSE 0 END +
            CASE WHEN c.claimed_amount > p.sum_insured THEN 20 ELSE 0 END
        ) >= 25 THEN 'MEDIUM'
        ELSE 'LOW'
    END AS risk_tier,
    -- Explanatory Risk Indicators List
    CONCAT_WS('; ',
        CASE WHEN (i.incident_date - p.start_date) <= 30 THEN 'Early loss within 30 days of policy inception' END,
        CASE WHEN (c.claimed_amount / p.sum_insured) >= 0.85 THEN 'High claim-to-sum-insured ratio (>=85%)' END,
        CASE WHEN COALESCE(ccf.past_claims_1yr, 0) >= 2 THEN 'Repeated claim frequency (>=2 claims in 1yr)' END,
        CASE WHEN COALESCE(di.rejected_doc_count, 0) > 0 THEN 'Document rejection anomaly detected' END,
        CASE WHEN c.claimed_amount > p.sum_insured THEN 'Claimed amount exceeds policy sum insured' END
    ) AS risk_indicators
FROM claim c
JOIN incident i ON c.incident_id = i.incident_id
JOIN asset a ON i.asset_id = a.asset_id
JOIN policy p ON a.policy_no = p.policy_no
LEFT JOIN customer_claim_frequency ccf ON c.claim_id = ccf.claim_id
LEFT JOIN doc_irregularities di ON c.claim_id = di.claim_id;

COMMENT ON VIEW v_fraud_scoring IS 'Phase 2: Multi-factor statistical fraud risk score evaluating early loss, severity, frequency, and document integrity';


-- ============================================================================
-- SECTION 5: PHASE 2 INDEXES
-- ============================================================================

-- Query: claim status history filtering and timeline ordering
CREATE INDEX IF NOT EXISTS idx_claim_status_history_claim_time ON claim_status_history(claim_id, changed_at ASC);

-- Query: repair estimate lookup by claim
CREATE INDEX IF NOT EXISTS idx_repair_estimate_claim ON repair_estimate(claim_id);

-- Query: repair estimate lookup by service provider
CREATE INDEX IF NOT EXISTS idx_repair_estimate_provider ON repair_estimate(provider_id);

-- Query: assessment link to repair estimate
CREATE INDEX IF NOT EXISTS idx_assessment_estimate ON assessment(estimate_id);

-- Query: app_user lookup during authentication
CREATE INDEX IF NOT EXISTS idx_app_user_username ON app_user(username);
CREATE INDEX IF NOT EXISTS idx_app_user_role ON app_user(role);


-- ============================================================================
-- SECTION 6: PHASE 2 SEED DATA & HISTORICAL BACKFILL
-- ============================================================================

-- 1. Seed Network Service Providers (Garages & Centers)
INSERT INTO service_provider (provider_id, name, provider_type, license_no, city, contact, is_network_partner)
VALUES
    (1, 'Apex Motor Works & Bodyshop', 'GARAGE', 'GAR-2025-001', 'Chennai', '+91 98765 43210', TRUE),
    (2, 'Metro Autocare Center', 'GARAGE', 'GAR-2025-002', 'Vellore', '+91 98765 43211', TRUE),
    (3, 'Apollo Emergency Health Care', 'HOSPITAL', 'HSP-2025-001', 'Chennai', '+91 98765 43212', TRUE),
    (4, 'City Diagnostics & Imaging Labs', 'DIAGNOSTIC_CENTER', 'DIA-2025-001', 'Bengaluru', '+91 98765 43213', TRUE),
    (5, 'BuildPro Structural Restorations', 'CONTRACTOR', 'CTR-2025-001', 'Vellore', '+91 98765 43214', TRUE)
ON CONFLICT (license_no) DO NOTHING;

SELECT setval('service_provider_provider_id_seq', (SELECT COALESCE(MAX(provider_id), 1) FROM service_provider));

-- 2. Seed Sample Repair Estimates
INSERT INTO repair_estimate (estimate_id, claim_id, provider_id, parts_cost, labor_cost, estimate_date, status)
VALUES
    (1, 1, 1, 35000.00, 15000.00, '2025-02-15', 'APPROVED'),
    (2, 2, 2, 12000.00, 6000.00, '2025-03-01', 'APPROVED')
ON CONFLICT (estimate_id) DO NOTHING;

SELECT setval('repair_estimate_estimate_id_seq', (SELECT COALESCE(MAX(estimate_id), 1) FROM repair_estimate));

-- Link sample estimate to assessment if assessment exists
UPDATE assessment SET estimate_id = 1 WHERE assessment_id = 1 AND estimate_id IS NULL;

-- 3. Seed Platform Stakeholder Accounts (app_user)
-- Passwords are set with SHA-256 standard digests:
-- 'customer123' -> b041c0aeb35bb0fa4aa668ca5a920b590196fdaf9a00eb852c9b7f4d123cc6d6
-- 'agent123'    -> f44d1ac9bf0c69b083380b86dbdf3b73797150e3cca4820ac399f7917e607647
-- 'officer123'  -> 118b8d35a17bcf2c7d2d790509e12308dc6332c5d234f0098d2d6be6700bebb1
-- 'manager123'  -> 866485796cfa8d7c0cf7111640205b83076433547577511d81f8030ae99ecea5
INSERT INTO app_user (username, password_hash, role, customer_id, agent_id, employee_id)
VALUES
    ('customer1', 'b041c0aeb35bb0fa4aa668ca5a920b590196fdaf9a00eb852c9b7f4d123cc6d6', 'CUSTOMER', 1, NULL, NULL),
    ('agent1',    'f44d1ac9bf0c69b083380b86dbdf3b73797150e3cca4820ac399f7917e607647', 'AGENT', NULL, 1, NULL),
    ('officer1',  '118b8d35a17bcf2c7d2d790509e12308dc6332c5d234f0098d2d6be6700bebb1', 'CLAIMS_OFFICER', NULL, NULL, 1),
    ('manager1',  '866485796cfa8d7c0cf7111640205b83076433547577511d81f8030ae99ecea5', 'MANAGER', NULL, NULL, 4)
ON CONFLICT (username) DO NOTHING;

-- 4. Backfill historical status events into claim_status_history for all existing claims
-- Ensures SLA and duration analysis views return comprehensive data across all 250+ claims.
INSERT INTO claim_status_history (claim_id, old_status, new_status, changed_at, changed_by, remarks)
SELECT 
    c.claim_id,
    NULL,
    'SUBMITTED',
    (c.filed_date::timestamp + INTERVAL '09:00:00'),
    c.employee_id,
    'Historical backfill: Claim submission'
FROM claim c
WHERE NOT EXISTS (
    SELECT 1 FROM claim_status_history h WHERE h.claim_id = c.claim_id AND h.new_status = 'SUBMITTED'
);

-- Backfill inspection transitions
INSERT INTO claim_status_history (claim_id, old_status, new_status, changed_at, changed_by, remarks)
SELECT 
    insp.claim_id,
    'SUBMITTED',
    'UNDER_INSPECTION',
    (insp.inspection_date::timestamp + INTERVAL '11:30:00'),
    insp.employee_id,
    'Historical backfill: Physical inspection recorded'
FROM inspection insp
WHERE NOT EXISTS (
    SELECT 1 FROM claim_status_history h WHERE h.claim_id = insp.claim_id AND h.new_status = 'UNDER_INSPECTION'
);

-- Backfill assessment transitions
INSERT INTO claim_status_history (claim_id, old_status, new_status, changed_at, changed_by, remarks)
SELECT 
    insp.claim_id,
    'UNDER_INSPECTION',
    'ASSESSED',
    (asm.assessment_date::timestamp + INTERVAL '14:00:00'),
    insp.employee_id,
    'Historical backfill: Loss quantification finalized'
FROM assessment asm
JOIN inspection insp ON asm.inspection_id = insp.inspection_id
WHERE NOT EXISTS (
    SELECT 1 FROM claim_status_history h WHERE h.claim_id = insp.claim_id AND h.new_status = 'ASSESSED'
);

-- Backfill decision transitions
INSERT INTO claim_status_history (claim_id, old_status, new_status, changed_at, changed_by, remarks)
SELECT 
    insp.claim_id,
    'ASSESSED',
    d.outcome,
    (d.decision_date::timestamp + INTERVAL '16:00:00'),
    insp.employee_id,
    CONCAT('Historical backfill: Decision adjudicated as ', d.outcome)
FROM decision d
JOIN assessment asm ON d.assessment_id = asm.assessment_id
JOIN inspection insp ON asm.inspection_id = insp.inspection_id
WHERE NOT EXISTS (
    SELECT 1 FROM claim_status_history h WHERE h.claim_id = insp.claim_id AND h.new_status = d.outcome
);

-- Backfill payment transitions
INSERT INTO claim_status_history (claim_id, old_status, new_status, changed_at, changed_by, remarks)
SELECT 
    insp.claim_id,
    'APPROVED',
    'SETTLED',
    (p.payment_date::timestamp + INTERVAL '17:30:00'),
    insp.employee_id,
    'Historical backfill: Indemnity payment disbursed'
FROM payment p
JOIN decision d ON p.decision_id = d.decision_id
JOIN assessment asm ON d.assessment_id = asm.assessment_id
JOIN inspection insp ON asm.inspection_id = insp.inspection_id
WHERE NOT EXISTS (
    SELECT 1 FROM claim_status_history h WHERE h.claim_id = insp.claim_id AND h.new_status = 'SETTLED'
);
