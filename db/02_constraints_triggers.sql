-- ============================================================================
-- Insurance Claim Management System - 02_constraints_triggers.sql
-- PL/pgSQL Business Rule Enforcement & Workflow State Synchronization Triggers
-- ============================================================================

-- ----------------------------------------------------------------------------
-- TRIGGER T1: Beneficiary Shares Allocation Cap
-- Business Rule: The sum of beneficiary share percentages for any single
-- policy must never exceed 100.00%.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_check_beneficiary_shares()
RETURNS TRIGGER AS $$
DECLARE
    v_total_share NUMERIC(7,2);
BEGIN
    SELECT COALESCE(SUM(share_percent), 0.00)
    INTO v_total_share
    FROM beneficiary
    WHERE policy_no = NEW.policy_no
      AND beneficiary_id <> COALESCE(NEW.beneficiary_id, -1);

    IF (v_total_share + NEW.share_percent) > 100.00 THEN
        RAISE EXCEPTION 'Total beneficiary shares for policy % exceed 100 percent (existing allocated: % percent, attempted: % percent)',
            NEW.policy_no, v_total_share, NEW.share_percent;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_check_beneficiary_shares ON beneficiary;
CREATE TRIGGER trg_check_beneficiary_shares
BEFORE INSERT OR UPDATE ON beneficiary
FOR EACH ROW
EXECUTE FUNCTION fn_check_beneficiary_shares();

-- ----------------------------------------------------------------------------
-- TRIGGER T2: Claim Filing Chronology Rule
-- Business Rule: A claim's filed_date must be greater than or equal to its
-- associated incident's incident_date. No retroactive incidents allowed.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_check_claim_filed_date()
RETURNS TRIGGER AS $$
DECLARE
    v_incident_date DATE;
BEGIN
    SELECT incident_date INTO v_incident_date
    FROM incident
    WHERE incident_id = NEW.incident_id;

    IF v_incident_date IS NULL THEN
        RAISE EXCEPTION 'Incident ID % does not exist.', NEW.incident_id;
    END IF;

    IF NEW.filed_date < v_incident_date THEN
        RAISE EXCEPTION 'Claim filed_date (%) cannot be prior to incident_date (%) for Incident ID %',
            NEW.filed_date, v_incident_date, NEW.incident_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_check_claim_filed_date ON claim;
CREATE TRIGGER trg_check_claim_filed_date
BEFORE INSERT OR UPDATE ON claim
FOR EACH ROW
EXECUTE FUNCTION fn_check_claim_filed_date();

-- ----------------------------------------------------------------------------
-- TRIGGER T3: Assessment Cross-Entity Coherence Rule
-- Business Rule: If assessment.investigation_id is populated, it MUST belong
-- to the exact same claim as assessment.inspection_id.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_check_assessment_claim_match()
RETURNS TRIGGER AS $$
DECLARE
    v_inspection_claim_id INT;
    v_investigation_claim_id INT;
BEGIN
    SELECT claim_id INTO v_inspection_claim_id
    FROM inspection
    WHERE inspection_id = NEW.inspection_id;

    IF v_inspection_claim_id IS NULL THEN
        RAISE EXCEPTION 'Inspection ID % not found.', NEW.inspection_id;
    END IF;

    IF NEW.investigation_id IS NOT NULL THEN
        SELECT claim_id INTO v_investigation_claim_id
        FROM investigation
        WHERE investigation_id = NEW.investigation_id;

        IF v_investigation_claim_id IS NULL THEN
            RAISE EXCEPTION 'Investigation ID % not found.', NEW.investigation_id;
        END IF;

        IF v_inspection_claim_id <> v_investigation_claim_id THEN
            RAISE EXCEPTION 'Investigation ID % (belongs to Claim %) does not belong to the same claim as Inspection ID % (Claim %)',
                NEW.investigation_id, v_investigation_claim_id, NEW.inspection_id, v_inspection_claim_id;
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_check_assessment_claim_match ON assessment;
CREATE TRIGGER trg_check_assessment_claim_match
BEFORE INSERT OR UPDATE ON assessment
FOR EACH ROW
EXECUTE FUNCTION fn_check_assessment_claim_match();

-- ----------------------------------------------------------------------------
-- TRIGGER T4: Decision Prerequisite & Open Investigation Guard
-- Business Rule: A decision cannot be recorded if the claim currently has an
-- open investigation (closed_date IS NULL).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_check_decision_investigation_closed()
RETURNS TRIGGER AS $$
DECLARE
    v_claim_id INT;
    v_open_count INT;
BEGIN
    SELECT insp.claim_id INTO v_claim_id
    FROM assessment a
    JOIN inspection insp ON a.inspection_id = insp.inspection_id
    WHERE a.assessment_id = NEW.assessment_id;

    IF v_claim_id IS NULL THEN
        RAISE EXCEPTION 'Assessment ID % is not associated with a valid claim.', NEW.assessment_id;
    END IF;

    SELECT COUNT(*) INTO v_open_count
    FROM investigation
    WHERE claim_id = v_claim_id AND closed_date IS NULL;

    IF v_open_count > 0 THEN
        RAISE EXCEPTION 'Cannot record decision: Claim % has % open investigation(s) awaiting closure.',
            v_claim_id, v_open_count;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_check_decision_investigation_closed ON decision;
CREATE TRIGGER trg_check_decision_investigation_closed
BEFORE INSERT OR UPDATE ON decision
FOR EACH ROW
EXECUTE FUNCTION fn_check_decision_investigation_closed();

-- ----------------------------------------------------------------------------
-- TRIGGER T5: Payment & Rejection Mutual Exclusivity and Outcome Verification
-- Business Rule: Payment can only link to an APPROVED decision; Rejection only
-- to a REJECTED decision. A decision can never have both.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_check_payment_decision()
RETURNS TRIGGER AS $$
DECLARE
    v_outcome VARCHAR(20);
    v_has_rejection BOOLEAN;
BEGIN
    SELECT outcome INTO v_outcome
    FROM decision
    WHERE decision_id = NEW.decision_id;

    IF v_outcome IS NULL THEN
        RAISE EXCEPTION 'Decision ID % does not exist.', NEW.decision_id;
    END IF;

    IF v_outcome <> 'APPROVED' THEN
        RAISE EXCEPTION 'Payment cannot be issued: Decision % outcome is %, expected APPROVED.',
            NEW.decision_id, v_outcome;
    END IF;

    SELECT EXISTS (SELECT 1 FROM rejection WHERE decision_id = NEW.decision_id)
    INTO v_has_rejection;

    IF v_has_rejection THEN
        RAISE EXCEPTION 'Decision % already has a rejection record; payment cannot be issued.', NEW.decision_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_check_payment_decision ON payment;
CREATE TRIGGER trg_check_payment_decision
BEFORE INSERT OR UPDATE ON payment
FOR EACH ROW
EXECUTE FUNCTION fn_check_payment_decision();

CREATE OR REPLACE FUNCTION fn_check_rejection_decision()
RETURNS TRIGGER AS $$
DECLARE
    v_outcome VARCHAR(20);
    v_has_payment BOOLEAN;
BEGIN
    SELECT outcome INTO v_outcome
    FROM decision
    WHERE decision_id = NEW.decision_id;

    IF v_outcome IS NULL THEN
        RAISE EXCEPTION 'Decision ID % does not exist.', NEW.decision_id;
    END IF;

    IF v_outcome <> 'REJECTED' THEN
        RAISE EXCEPTION 'Rejection record cannot be created: Decision % outcome is %, expected REJECTED.',
            NEW.decision_id, v_outcome;
    END IF;

    SELECT EXISTS (SELECT 1 FROM payment WHERE decision_id = NEW.decision_id)
    INTO v_has_payment;

    IF v_has_payment THEN
        RAISE EXCEPTION 'Decision % already has a payment record; rejection cannot be created.', NEW.decision_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_check_rejection_decision ON rejection;
CREATE TRIGGER trg_check_rejection_decision
BEFORE INSERT OR UPDATE ON rejection
FOR EACH ROW
EXECUTE FUNCTION fn_check_rejection_decision();

-- ----------------------------------------------------------------------------
-- TRIGGER T6: Payment Ceiling Rule
-- Business Rule: payment.amount_paid must be <= LEAST(assessed_amount, policy.sum_insured).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_check_payment_amount()
RETURNS TRIGGER AS $$
DECLARE
    v_assessed_amount NUMERIC(12,2);
    v_sum_insured NUMERIC(12,2);
    v_ceiling NUMERIC(12,2);
BEGIN
    SELECT a.assessed_amount, p.sum_insured
    INTO v_assessed_amount, v_sum_insured
    FROM decision d
    JOIN assessment a ON d.assessment_id = a.assessment_id
    JOIN inspection insp ON a.inspection_id = insp.inspection_id
    JOIN claim c ON insp.claim_id = c.claim_id
    JOIN incident inc ON c.incident_id = inc.incident_id
    JOIN asset ast ON inc.asset_id = ast.asset_id
    JOIN policy p ON ast.policy_no = p.policy_no
    WHERE d.decision_id = NEW.decision_id;

    IF v_assessed_amount IS NULL OR v_sum_insured IS NULL THEN
        RAISE EXCEPTION 'Could not resolve policy sum insured and assessed amount for Decision ID %', NEW.decision_id;
    END IF;

    v_ceiling := LEAST(v_assessed_amount, v_sum_insured);

    IF NEW.amount_paid > v_ceiling THEN
        RAISE EXCEPTION 'Payment amount (%) exceeds maximum payable ceiling (%) [LEAST of Assessed: %, Sum Insured: %]',
            NEW.amount_paid, v_ceiling, v_assessed_amount, v_sum_insured;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_check_payment_amount ON payment;
CREATE TRIGGER trg_check_payment_amount
BEFORE INSERT OR UPDATE ON payment
FOR EACH ROW
EXECUTE FUNCTION fn_check_payment_amount();

-- ----------------------------------------------------------------------------
-- TRIGGER T7: Automated Claim Lifecycle Status Synchronization
-- Business Rule: Auto-sync claim.status from workflow lifecycle events:
-- - Document inserted with PENDING (if current status is SUBMITTED) -> DOCUMENTS_PENDING
-- - Inspection inserted -> UNDER_INSPECTION
-- - Investigation opened -> UNDER_INVESTIGATION
-- - Assessment inserted -> ASSESSED
-- - Decision approved -> APPROVED, rejected -> REJECTED
-- - Payment inserted -> SETTLED
-- ----------------------------------------------------------------------------

-- 7.1 Document event sync
CREATE OR REPLACE FUNCTION fn_sync_claim_status_document()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.verification_status = 'PENDING' THEN
        UPDATE claim
        SET status = 'DOCUMENTS_PENDING'
        WHERE claim_id = NEW.claim_id
          AND status = 'SUBMITTED';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_claim_status_document ON document;
CREATE TRIGGER trg_sync_claim_status_document
AFTER INSERT ON document
FOR EACH ROW
EXECUTE FUNCTION fn_sync_claim_status_document();

-- 7.2 Inspection event sync
CREATE OR REPLACE FUNCTION fn_sync_claim_status_inspection()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE claim
    SET status = 'UNDER_INSPECTION'
    WHERE claim_id = NEW.claim_id
      AND status IN ('SUBMITTED', 'DOCUMENTS_PENDING');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_claim_status_inspection ON inspection;
CREATE TRIGGER trg_sync_claim_status_inspection
AFTER INSERT ON inspection
FOR EACH ROW
EXECUTE FUNCTION fn_sync_claim_status_inspection();

-- 7.3 Investigation event sync
CREATE OR REPLACE FUNCTION fn_sync_claim_status_investigation()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE claim
    SET status = 'UNDER_INVESTIGATION'
    WHERE claim_id = NEW.claim_id
      AND status IN ('SUBMITTED', 'DOCUMENTS_PENDING', 'UNDER_INSPECTION');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_claim_status_investigation ON investigation;
CREATE TRIGGER trg_sync_claim_status_investigation
AFTER INSERT ON investigation
FOR EACH ROW
EXECUTE FUNCTION fn_sync_claim_status_investigation();

-- 7.4 Assessment event sync
CREATE OR REPLACE FUNCTION fn_sync_claim_status_assessment()
RETURNS TRIGGER AS $$
DECLARE
    v_claim_id INT;
BEGIN
    SELECT claim_id INTO v_claim_id
    FROM inspection
    WHERE inspection_id = NEW.inspection_id;

    IF v_claim_id IS NOT NULL THEN
        UPDATE claim
        SET status = 'ASSESSED'
        WHERE claim_id = v_claim_id
          AND status IN ('SUBMITTED', 'DOCUMENTS_PENDING', 'UNDER_INSPECTION', 'UNDER_INVESTIGATION');
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_claim_status_assessment ON assessment;
CREATE TRIGGER trg_sync_claim_status_assessment
AFTER INSERT ON assessment
FOR EACH ROW
EXECUTE FUNCTION fn_sync_claim_status_assessment();

-- 7.5 Decision event sync
CREATE OR REPLACE FUNCTION fn_sync_claim_status_decision()
RETURNS TRIGGER AS $$
DECLARE
    v_claim_id INT;
BEGIN
    SELECT insp.claim_id INTO v_claim_id
    FROM assessment a
    JOIN inspection insp ON a.inspection_id = insp.inspection_id
    WHERE a.assessment_id = NEW.assessment_id;

    IF v_claim_id IS NOT NULL THEN
        IF NEW.outcome = 'APPROVED' THEN
            UPDATE claim
            SET status = 'APPROVED'
            WHERE claim_id = v_claim_id;
        ELSIF NEW.outcome = 'REJECTED' THEN
            UPDATE claim
            SET status = 'REJECTED'
            WHERE claim_id = v_claim_id;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_claim_status_decision ON decision;
CREATE TRIGGER trg_sync_claim_status_decision
AFTER INSERT ON decision
FOR EACH ROW
EXECUTE FUNCTION fn_sync_claim_status_decision();

-- 7.6 Payment event sync
CREATE OR REPLACE FUNCTION fn_sync_claim_status_payment()
RETURNS TRIGGER AS $$
DECLARE
    v_claim_id INT;
BEGIN
    SELECT insp.claim_id INTO v_claim_id
    FROM decision d
    JOIN assessment a ON d.assessment_id = a.assessment_id
    JOIN inspection insp ON a.inspection_id = insp.inspection_id
    WHERE d.decision_id = NEW.decision_id;

    IF v_claim_id IS NOT NULL THEN
        UPDATE claim
        SET status = 'SETTLED'
        WHERE claim_id = v_claim_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_claim_status_payment ON payment;
CREATE TRIGGER trg_sync_claim_status_payment
AFTER INSERT ON payment
FOR EACH ROW
EXECUTE FUNCTION fn_sync_claim_status_payment();
