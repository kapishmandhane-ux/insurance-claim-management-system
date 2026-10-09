-- ============================================================================
-- Insurance Claim Management System - 04_views_reports.sql
-- Analytical Reports implemented as SQL Views and Functions
-- Incorporates CTEs, Nested Subqueries, and Window Functions
-- ============================================================================

-- ----------------------------------------------------------------------------
-- R1: Claim Eligibility & Compliance Assessment View
-- Path: claim -> incident -> asset -> policy
-- Evaluates temporal coverage validity and coverage indemnity limit limits.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_claim_eligibility AS
SELECT 
    c.claim_id,
    c.filed_date,
    c.claimed_amount,
    c.status AS claim_status,
    i.incident_id,
    i.incident_date,
    i.incident_type,
    a.asset_id,
    a.asset_type,
    p.policy_no,
    p.start_date AS policy_start_date,
    p.end_date AS policy_end_date,
    p.sum_insured,
    p.status AS policy_status,
    CASE
        WHEN i.incident_date > p.end_date THEN 'INELIGIBLE - Policy expired'
        WHEN i.incident_date < p.start_date THEN 'INELIGIBLE - Policy not yet started'
        WHEN c.claimed_amount > p.sum_insured THEN 'REVIEW - Exceeds coverage'
        ELSE 'ELIGIBLE'
    END AS eligibility_status
FROM claim c
JOIN incident i ON c.incident_id = i.incident_id
JOIN asset a ON i.asset_id = a.asset_id
JOIN policy p ON a.policy_no = p.policy_no;

COMMENT ON VIEW v_claim_eligibility IS 'R1: Evaluates claim eligibility against policy validity window and sum insured';

-- ----------------------------------------------------------------------------
-- R2: Rejected Claim Root Cause Analysis View
-- Uses a Common Table Expression (CTE) to traverse Decision -> Assessment ->
-- Inspection -> Claim -> Employee, grouping repudiated claims by handling
-- claims officer and denial rationale.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_rejected_claim_analysis AS
WITH rejected_claim_details AS (
    SELECT 
        c.claim_id,
        c.employee_id AS handling_employee_id,
        e.name AS employee_name,
        e.branch AS employee_branch,
        r.reason AS rejection_reason,
        c.claimed_amount,
        d.decision_date
    FROM rejection r
    JOIN decision d ON r.decision_id = d.decision_id
    JOIN assessment asm ON d.assessment_id = asm.assessment_id
    JOIN inspection insp ON asm.inspection_id = insp.inspection_id
    JOIN claim c ON insp.claim_id = c.claim_id
    JOIN employee e ON c.employee_id = e.employee_id
    WHERE d.outcome = 'REJECTED'
)
SELECT 
    handling_employee_id,
    employee_name,
    employee_branch,
    rejection_reason,
    COUNT(*) AS rejection_count,
    SUM(claimed_amount) AS total_rejected_claimed_amount,
    ROUND(AVG(claimed_amount), 2) AS avg_rejected_claimed_amount
FROM rejected_claim_details
GROUP BY handling_employee_id, employee_name, employee_branch, rejection_reason
ORDER BY rejection_count DESC, handling_employee_id ASC;

COMMENT ON VIEW v_rejected_claim_analysis IS 'R2: CTE-based aggregation of rejected claims by officer and rejection reason';

-- ----------------------------------------------------------------------------
-- R3: Agent Performance & Premium Inflow Analysis
-- Uses LEFT JOIN to ensure agents with zero sales/premiums are not filtered out.
-- Uses DENSE_RANK() Window Function to rank agent revenue production.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_agent_performance AS
SELECT 
    ag.agent_id,
    ag.name AS agent_name,
    ag.license_no,
    ag.contact,
    COUNT(DISTINCT p.policy_no) AS policies_sold,
    COALESCE(SUM(pp.amount), 0.00) AS premium_collected,
    DENSE_RANK() OVER (ORDER BY COALESCE(SUM(pp.amount), 0.00) DESC) AS rank_by_premium
FROM agent ag
LEFT JOIN policy p ON ag.agent_id = p.agent_id
LEFT JOIN premium_payment pp ON p.policy_no = pp.policy_no
GROUP BY ag.agent_id, ag.name, ag.license_no, ag.contact
ORDER BY rank_by_premium ASC, policies_sold DESC, ag.agent_id ASC;

COMMENT ON VIEW v_agent_performance IS 'R3: Agent sales metrics and premium collections using window function rank';

-- ----------------------------------------------------------------------------
-- R4: Periodic Premium Collection Matrix
-- Totals collections by calendar month, policy product type, and payment mode.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_premium_collection AS
SELECT 
    TO_CHAR(pp.payment_date, 'YYYY-MM') AS payment_month,
    pt.type_name AS policy_type,
    pp.mode AS payment_mode,
    COUNT(pp.premium_id) AS total_transactions,
    SUM(pp.amount) AS total_premium_amount,
    ROUND(AVG(pp.amount), 2) AS avg_payment_amount
FROM premium_payment pp
JOIN policy p ON pp.policy_no = p.policy_no
JOIN policy_type pt ON p.type_id = pt.type_id
GROUP BY TO_CHAR(pp.payment_date, 'YYYY-MM'), pt.type_name, pp.mode
ORDER BY payment_month DESC, pt.type_name ASC, pp.mode ASC;

COMMENT ON VIEW v_premium_collection IS 'R4: Premium revenue aggregated across calendar months, lines of business, and payment channels';

-- ----------------------------------------------------------------------------
-- R5: Claims with Outstanding Document Verification
-- Uses Nested Subqueries to locate claims awaiting evidentiary verification
-- or carrying unverified / rejected documents.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_claims_pending_documents AS
SELECT 
    c.claim_id,
    c.filed_date,
    c.claimed_amount,
    c.status AS claim_status,
    c.employee_id AS handling_employee_id,
    e.name AS employee_name,
    (SELECT COUNT(*) FROM document d WHERE d.claim_id = c.claim_id) AS total_documents,
    (SELECT COUNT(*) FROM document d WHERE d.claim_id = c.claim_id AND d.verification_status = 'PENDING') AS pending_documents,
    (SELECT COUNT(*) FROM document d WHERE d.claim_id = c.claim_id AND d.verification_status = 'REJECTED') AS rejected_documents
FROM claim c
JOIN employee e ON c.employee_id = e.employee_id
WHERE c.status = 'DOCUMENTS_PENDING'
   OR c.claim_id IN (
       SELECT doc.claim_id 
       FROM document doc 
       WHERE doc.verification_status <> 'VERIFIED'
   )
ORDER BY c.filed_date ASC, c.claim_id ASC;

COMMENT ON VIEW v_claims_pending_documents IS 'R5: Claims obstructed by pending or deficient verification documents';

-- ----------------------------------------------------------------------------
-- R6: Claims Awaiting Inspection (Aging SLA Analysis)
-- Identifies claims uninspected beyond SLA threshold N days (default 7 days).
-- Implemented as parameterised function fn_claims_awaiting_inspection(INT)
-- and convenience default view v_claims_awaiting_inspection.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_claims_awaiting_inspection(p_days INT DEFAULT 7)
RETURNS TABLE (
    claim_id INT,
    filed_date DATE,
    days_waiting INT,
    claimed_amount NUMERIC(12,2),
    status VARCHAR(30),
    handling_employee_id INT,
    employee_name VARCHAR(100)
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        c.claim_id,
        c.filed_date,
        (CURRENT_DATE - c.filed_date)::INT AS days_waiting,
        c.claimed_amount,
        c.status,
        c.employee_id,
        e.name
    FROM claim c
    JOIN employee e ON c.employee_id = e.employee_id
    WHERE NOT EXISTS (
        SELECT 1 
        FROM inspection insp 
        WHERE insp.claim_id = c.claim_id
    )
    AND (CURRENT_DATE - c.filed_date) >= p_days
    AND c.status NOT IN ('APPROVED', 'REJECTED', 'SETTLED')
    ORDER BY days_waiting DESC, c.claim_id ASC;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE VIEW v_claims_awaiting_inspection AS
SELECT * FROM fn_claims_awaiting_inspection(7);

COMMENT ON FUNCTION fn_claims_awaiting_inspection(INT) IS 'R6: Parameterised SLA check for claims awaiting adjuster inspection after N days';
COMMENT ON VIEW v_claims_awaiting_inspection IS 'R6: Default 7-day SLA backlog view of uninspected claims';

-- ----------------------------------------------------------------------------
-- R7: Fraud Investigation Findings vs Final Adjudication Cross-Tabulation
-- Tracks correlation between special fraud investigations and final claim decisions.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_investigation_vs_decision AS
SELECT 
    COALESCE(inv.outcome, 'NO_INVESTIGATION') AS investigation_outcome,
    d.outcome AS decision_outcome,
    COUNT(*) AS claim_count,
    SUM(c.claimed_amount) AS total_claimed_amount,
    COALESCE(SUM(pay.amount_paid), 0.00) AS total_paid_amount
FROM claim c
JOIN inspection insp ON c.claim_id = insp.claim_id
JOIN assessment asm ON insp.inspection_id = asm.inspection_id
JOIN decision d ON asm.assessment_id = d.assessment_id
LEFT JOIN investigation inv ON asm.investigation_id = inv.investigation_id
LEFT JOIN payment pay ON d.decision_id = pay.decision_id
GROUP BY COALESCE(inv.outcome, 'NO_INVESTIGATION'), d.outcome
ORDER BY investigation_outcome ASC, decision_outcome ASC;

COMMENT ON VIEW v_investigation_vs_decision IS 'R7: Cross-tabulation of fraud investigation outcomes against final adjudication decisions';

-- ----------------------------------------------------------------------------
-- R8: Filter Views over Eligibility Framework
-- R8.1 Claims filed for losses occurring outside policy tenure
-- R8.2 Claims filed exceeding policy sum insured coverage limit
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_expired_policy_claims AS
SELECT 
    claim_id,
    filed_date,
    claimed_amount,
    claim_status,
    incident_id,
    incident_date,
    incident_type,
    policy_no,
    policy_start_date,
    policy_end_date,
    sum_insured,
    policy_status,
    eligibility_status
FROM v_claim_eligibility
WHERE eligibility_status = 'INELIGIBLE - Policy expired';

COMMENT ON VIEW v_expired_policy_claims IS 'R8.1: Filter view isolating claims with incident occurring post policy expiration';

CREATE OR REPLACE VIEW v_claims_exceeding_coverage AS
SELECT 
    claim_id,
    filed_date,
    claimed_amount,
    claim_status,
    incident_id,
    incident_date,
    incident_type,
    policy_no,
    policy_start_date,
    policy_end_date,
    sum_insured,
    policy_status,
    eligibility_status
FROM v_claim_eligibility
WHERE eligibility_status = 'REVIEW - Exceeds coverage';

COMMENT ON VIEW v_claims_exceeding_coverage IS 'R8.2: Filter view isolating claims where claimed amount exceeds sum insured';

-- ----------------------------------------------------------------------------
-- R9: Derived Policy Status View & Operational Lifecycle Synchronization
-- Computes real-time policy health based on expiration dates and premium continuity.
-- refresh_policy_status() updates policy.status to match derived state.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_policy_status_derived AS
WITH latest_payments AS (
    SELECT 
        policy_no,
        MAX(payment_date) AS last_payment_date
    FROM premium_payment
    GROUP BY policy_no
)
SELECT 
    p.policy_no,
    p.customer_id,
    p.start_date,
    p.end_date,
    p.status AS current_status,
    lp.last_payment_date,
    CASE 
        WHEN p.status = 'CANCELLED' THEN 'CANCELLED'
        WHEN CURRENT_DATE > p.end_date THEN 'EXPIRED'
        WHEN (lp.last_payment_date IS NULL AND CURRENT_DATE > (p.start_date + INTERVAL '90 days'))
             OR (lp.last_payment_date IS NOT NULL AND CURRENT_DATE > (lp.last_payment_date + INTERVAL '90 days')) THEN 'LAPSED'
        ELSE 'ACTIVE'
    END AS derived_status
FROM policy p
LEFT JOIN latest_payments lp ON p.policy_no = lp.policy_no;

COMMENT ON VIEW v_policy_status_derived IS 'R9: Dynamically derives current policy status based on expiration date and payment continuity';

CREATE OR REPLACE FUNCTION refresh_policy_status()
RETURNS INT AS $$
DECLARE
    v_updated_count INT := 0;
BEGIN
    WITH updates AS (
        UPDATE policy p
        SET status = v.derived_status
        FROM v_policy_status_derived v
        WHERE p.policy_no = v.policy_no
          AND p.status <> v.derived_status
        RETURNING 1
    )
    SELECT COUNT(*) INTO v_updated_count FROM updates;
    
    RETURN v_updated_count;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION refresh_policy_status() IS 'R9: Operational procedure to synchronize policy status to derived health';
