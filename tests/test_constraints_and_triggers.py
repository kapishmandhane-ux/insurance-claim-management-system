"""
Tests proving CHECK constraints and PL/pgSQL triggers (T1-T7) reject bad data
in real PostgreSQL 16 database.
"""

import pytest
import psycopg
from psycopg import errors
from datetime import date

def test_check_policy_dates(conn):
    """CHECK: policy.end_date must be > policy.start_date."""
    with conn.cursor() as cur:
        with pytest.raises(errors.CheckViolation) as exc:
            with conn.transaction():
                cur.execute(
                    """
                    INSERT INTO policy (policy_no, customer_id, agent_id, type_id, start_date, end_date, sum_insured, status)
                    VALUES ('POL-TEST-FAIL-01', 1, 1, 1, '2025-06-01', '2025-05-01', 100000.00, 'ACTIVE');
                    """
                )
        assert "chk_policy_dates" in str(exc.value)

def test_check_policy_sum_insured_positive(conn):
    """CHECK: policy.sum_insured must be > 0."""
    with conn.cursor() as cur:
        with pytest.raises(errors.CheckViolation) as exc:
            with conn.transaction():
                cur.execute(
                    """
                    INSERT INTO policy (policy_no, customer_id, agent_id, type_id, start_date, end_date, sum_insured, status)
                    VALUES ('POL-TEST-FAIL-02', 1, 1, 1, '2025-01-01', '2026-01-01', -500.00, 'ACTIVE');
                    """
                )
        assert "chk_policy_sum_insured" in str(exc.value)

def test_check_premium_amount_positive(conn):
    """CHECK: premium_payment.amount must be > 0."""
    with conn.cursor() as cur:
        with pytest.raises(errors.CheckViolation) as exc:
            with conn.transaction():
                cur.execute(
                    """
                    INSERT INTO premium_payment (policy_no, payment_date, amount, mode)
                    VALUES ('POL-2025-000002', '2025-01-01', 0.00, 'CASH');
                    """
                )
        assert "chk_premium_amount" in str(exc.value)

def test_check_premium_mode_valid(conn):
    """CHECK: premium_payment.mode must be in ('CASH','CARD','UPI','NET_BANKING','CHEQUE')."""
    with conn.cursor() as cur:
        with pytest.raises(errors.CheckViolation) as exc:
            with conn.transaction():
                cur.execute(
                    """
                    INSERT INTO premium_payment (policy_no, payment_date, amount, mode)
                    VALUES ('POL-2025-000002', '2025-01-01', 1000.00, 'BITCOIN');
                    """
                )
        assert "chk_premium_mode" in str(exc.value)

def test_check_claim_amount_positive(conn):
    """CHECK: claim.claimed_amount must be > 0."""
    with conn.cursor() as cur:
        with pytest.raises(errors.CheckViolation) as exc:
            with conn.transaction():
                cur.execute(
                    """
                    INSERT INTO claim (incident_id, employee_id, filed_date, claimed_amount, status)
                    VALUES (1, 1, '2025-01-01', -100.00, 'SUBMITTED');
                    """
                )
        assert "chk_claim_amount" in str(exc.value)

def test_trigger_t1_beneficiary_shares_cap(conn):
    """TRIGGER T1: Beneficiary shares for one policy must never exceed 100%."""
    import uuid
    pol_no = f"POL-TEST-T1-{uuid.uuid4().hex[:6]}"
    with conn.cursor() as cur:
        # Create a fresh policy for isolated beneficiary test
        with conn.transaction():
            cur.execute(
                f"""
                INSERT INTO policy (policy_no, customer_id, agent_id, type_id, start_date, end_date, sum_insured, status)
                VALUES ('{pol_no}', 1, 1, 1, '2025-01-01', '2026-01-01', 500000.00, 'ACTIVE');
                INSERT INTO beneficiary (policy_no, name, relationship, share_percent)
                VALUES ('{pol_no}', 'Nominee A', 'Spouse', 70.00);
                """
            )
        # Attempt adding second beneficiary with 40% (total 110%)
        with pytest.raises(errors.RaiseException) as exc:
            with conn.transaction():
                cur.execute(
                    f"""
                    INSERT INTO beneficiary (policy_no, name, relationship, share_percent)
                    VALUES ('{pol_no}', 'Nominee B', 'Child', 40.00);
                    """
                )
        assert "exceed 100 percent" in str(exc.value)

def test_trigger_t2_claim_filed_date_chronology(conn):
    """TRIGGER T2: A claim's filed_date must be >= its incident's incident_date."""
    with conn.cursor() as cur:
        with conn.transaction():
            # Incident 1 occurred on 2024-03-15
            cur.execute("SELECT incident_date FROM incident WHERE incident_id = 1;")
            inc_date = cur.fetchone()["incident_date"]
            
        # Attempt filing with a date prior to incident
        with pytest.raises(errors.RaiseException) as exc:
            with conn.transaction():
                cur.execute(
                    """
                    INSERT INTO claim (incident_id, employee_id, filed_date, claimed_amount, status)
                    VALUES (1, 1, '2024-03-01', 20000.00, 'SUBMITTED');
                    """
                )
        assert "cannot be prior to incident_date" in str(exc.value)

def test_trigger_t3_assessment_investigation_claim_mismatch(conn):
    """TRIGGER T3: assessment.investigation_id must belong to the same claim as inspection_id."""
    with conn.cursor() as cur:
        # Inspection 1 belongs to Claim 1; Investigation 1 belongs to Claim 5
        with pytest.raises(errors.RaiseException) as exc:
            with conn.transaction():
                cur.execute(
                    """
                    INSERT INTO assessment (inspection_id, investigation_id, assessed_amount, assessment_date)
                    VALUES (1, 1, 30000.00, '2024-05-01');
                    """
                )
        assert "does not belong to the same claim" in str(exc.value)

def test_trigger_t4_decision_blocked_by_open_investigation(conn):
    """TRIGGER T4: Decision blocked if claim has an open investigation (closed_date IS NULL)."""
    with conn.cursor() as cur:
        with conn.transaction():
            # Setup a test claim with an open investigation
            cur.execute(
                """
                INSERT INTO policy (policy_no, customer_id, agent_id, type_id, start_date, end_date, sum_insured, status)
                VALUES ('POL-TEST-T4', 1, 1, 1, '2025-01-01', '2026-01-01', 500000.00, 'ACTIVE')
                ON CONFLICT (policy_no) DO NOTHING;
                """
            )
            cur.execute(
                """
                INSERT INTO asset (policy_no, asset_type, description, value)
                VALUES ('POL-TEST-T4', 'Vehicle', 'Test Car', 500000.00) RETURNING asset_id;
                """
            )
            ast_id = cur.fetchone()["asset_id"]
            cur.execute(
                f"""
                INSERT INTO incident (asset_id, incident_date, incident_type, location)
                VALUES ({ast_id}, '2025-02-01', 'Collision', 'Test Loc') RETURNING incident_id;
                """
            )
            inc_id = cur.fetchone()["incident_id"]
            cur.execute(
                f"""
                INSERT INTO claim (incident_id, employee_id, filed_date, claimed_amount)
                VALUES ({inc_id}, 1, '2025-02-05', 40000.00) RETURNING claim_id;
                """
            )
            cid = cur.fetchone()["claim_id"]
            cur.execute(
                f"""
                INSERT INTO inspection (claim_id, employee_id, findings, inspection_date)
                VALUES ({cid}, 9, 'Inspection done', '2025-02-10') RETURNING inspection_id;
                """
            )
            insp_id = cur.fetchone()["inspection_id"]
            # Open an investigation without closing it
            cur.execute(
                f"""
                INSERT INTO investigation (claim_id, reason, opened_date, closed_date)
                VALUES ({cid}, 'Open inquiry', '2025-02-12', NULL);
                """
            )
            cur.execute(
                f"""
                INSERT INTO assessment (inspection_id, assessed_amount, assessment_date)
                VALUES ({insp_id}, 35000.00, '2025-02-15') RETURNING assessment_id;
                """
            )
            asm_id = cur.fetchone()["assessment_id"]

        # Attempt recording decision on assessment with open investigation
        with pytest.raises(errors.RaiseException) as exc:
            with conn.transaction():
                cur.execute(
                    f"""
                    INSERT INTO decision (assessment_id, outcome, decision_date)
                    VALUES ({asm_id}, 'APPROVED', '2025-02-20');
                    """
                )
        assert "open investigation" in str(exc.value)

def test_trigger_t5_payment_and_rejection_mutual_exclusivity(conn):
    """TRIGGER T5: Payment requires APPROVED; Rejection requires REJECTED; Cannot have both."""
    with conn.cursor() as cur:
        # Part A: Attempt payment for REJECTED decision (Decision 1 is REJECTED)
        with pytest.raises(errors.RaiseException) as exc:
            with conn.transaction():
                cur.execute(
                    """
                    INSERT INTO payment (decision_id, amount_paid, payment_date)
                    VALUES (1, 10000.00, '2024-04-01');
                    """
                )
        assert "expected APPROVED" in str(exc.value)

        # Part B: Attempt rejection for APPROVED decision (Decision 4 is APPROVED)
        with pytest.raises(errors.RaiseException) as exc2:
            with conn.transaction():
                cur.execute(
                    """
                    INSERT INTO rejection (decision_id, reason)
                    VALUES (4, 'Invalid attempt');
                    """
                )
        assert "expected REJECTED" in str(exc2.value) or "already has a payment" in str(exc2.value)

def test_trigger_t6_payment_amount_ceiling(conn):
    """TRIGGER T6: payment.amount_paid must be <= LEAST(assessed_amount, policy.sum_insured)."""
    with conn.cursor() as cur:
        with conn.transaction():
            # Setup a claim with assessed amount = 20,000 and sum insured = 50,000
            cur.execute(
                """
                INSERT INTO policy (policy_no, customer_id, agent_id, type_id, start_date, end_date, sum_insured, status)
                VALUES ('POL-TEST-T6', 1, 1, 1, '2025-01-01', '2026-01-01', 50000.00, 'ACTIVE')
                ON CONFLICT (policy_no) DO NOTHING;
                """
            )
            cur.execute(
                """
                INSERT INTO asset (policy_no, asset_type, description, value)
                VALUES ('POL-TEST-T6', 'Vehicle', 'Car T6', 50000.00) RETURNING asset_id;
                """
            )
            ast_id = cur.fetchone()["asset_id"]
            cur.execute(
                f"""
                INSERT INTO incident (asset_id, incident_date, incident_type, location)
                VALUES ({ast_id}, '2025-02-01', 'Collision', 'Test') RETURNING incident_id;
                """
            )
            inc_id = cur.fetchone()["incident_id"]
            cur.execute(
                f"""
                INSERT INTO claim (incident_id, employee_id, filed_date, claimed_amount)
                VALUES ({inc_id}, 1, '2025-02-05', 25000.00) RETURNING claim_id;
                """
            )
            cid = cur.fetchone()["claim_id"]
            cur.execute(
                f"""
                INSERT INTO inspection (claim_id, employee_id, findings)
                VALUES ({cid}, 9, 'Inspected') RETURNING inspection_id;
                """
            )
            insp_id = cur.fetchone()["inspection_id"]
            cur.execute(
                f"""
                INSERT INTO assessment (inspection_id, assessed_amount)
                VALUES ({insp_id}, 20000.00) RETURNING assessment_id;
                """
            )
            asm_id = cur.fetchone()["assessment_id"]
            cur.execute(
                f"""
                INSERT INTO decision (assessment_id, outcome)
                VALUES ({asm_id}, 'APPROVED') RETURNING decision_id;
                """
            )
            dec_id = cur.fetchone()["decision_id"]

        # Attempt paying 25,000 (exceeds assessed ceiling of 20,000)
        with pytest.raises(errors.RaiseException) as exc:
            with conn.transaction():
                cur.execute(
                    f"""
                    INSERT INTO payment (decision_id, amount_paid)
                    VALUES ({dec_id}, 25000.00);
                    """
                )
        assert "exceeds maximum payable ceiling" in str(exc.value)

def test_trigger_t7_claim_status_auto_sync(conn):
    """TRIGGER T7: Auto-sync claim.status from lifecycle workflow events."""
    with conn.cursor() as cur:
        # 1. New claim -> SUBMITTED
        with conn.transaction():
            cur.execute(
                """
                INSERT INTO policy (policy_no, customer_id, agent_id, type_id, start_date, end_date, sum_insured, status)
                VALUES ('POL-TEST-T7', 1, 1, 1, '2025-01-01', '2026-01-01', 300000.00, 'ACTIVE')
                ON CONFLICT (policy_no) DO NOTHING;
                """
            )
            cur.execute(
                """
                INSERT INTO asset (policy_no, asset_type, description, value)
                VALUES ('POL-TEST-T7', 'Vehicle', 'Car T7', 300000.00) RETURNING asset_id;
                """
            )
            ast_id = cur.fetchone()["asset_id"]
            cur.execute(
                f"""
                INSERT INTO incident (asset_id, incident_date, incident_type, location)
                VALUES ({ast_id}, '2025-03-01', 'Collision', 'Test') RETURNING incident_id;
                """
            )
            inc_id = cur.fetchone()["incident_id"]
            cur.execute(
                f"""
                INSERT INTO claim (incident_id, employee_id, filed_date, claimed_amount)
                VALUES ({inc_id}, 1, '2025-03-05', 30000.00) RETURNING claim_id;
                """
            )
            cid = cur.fetchone()["claim_id"]

        cur.execute(f"SELECT status FROM claim WHERE claim_id = {cid};")
        assert cur.fetchone()["status"] == "SUBMITTED"

        # 2. Add PENDING document -> status becomes DOCUMENTS_PENDING
        with conn.transaction():
            cur.execute(
                f"""
                INSERT INTO document (claim_id, doc_type, verification_status)
                VALUES ({cid}, 'FIR Copy', 'PENDING');
                """
            )
        cur.execute(f"SELECT status FROM claim WHERE claim_id = {cid};")
        assert cur.fetchone()["status"] == "DOCUMENTS_PENDING"

        # 3. Add inspection -> status becomes UNDER_INSPECTION
        with conn.transaction():
            cur.execute(
                f"""
                INSERT INTO inspection (claim_id, employee_id, findings)
                VALUES ({cid}, 9, 'Inspection done') RETURNING inspection_id;
                """
            )
            insp_id = cur.fetchone()["inspection_id"]
        cur.execute(f"SELECT status FROM claim WHERE claim_id = {cid};")
        assert cur.fetchone()["status"] == "UNDER_INSPECTION"

        # 4. Open investigation -> status becomes UNDER_INVESTIGATION
        with conn.transaction():
            cur.execute(
                f"""
                INSERT INTO investigation (claim_id, reason, opened_date)
                VALUES ({cid}, 'Check veracity', '2025-03-08') RETURNING investigation_id;
                """
            )
            inv_id = cur.fetchone()["investigation_id"]
        cur.execute(f"SELECT status FROM claim WHERE claim_id = {cid};")
        assert cur.fetchone()["status"] == "UNDER_INVESTIGATION"

        # Close investigation
        with conn.transaction():
            cur.execute(
                f"""
                UPDATE investigation
                SET outcome = 'Cleared', closed_date = '2025-03-12'
                WHERE investigation_id = {inv_id};
                """
            )

        # 5. Add assessment -> status becomes ASSESSED
        with conn.transaction():
            cur.execute(
                f"""
                INSERT INTO assessment (inspection_id, investigation_id, assessed_amount)
                VALUES ({insp_id}, {inv_id}, 25000.00) RETURNING assessment_id;
                """
            )
            asm_id = cur.fetchone()["assessment_id"]
        cur.execute(f"SELECT status FROM claim WHERE claim_id = {cid};")
        assert cur.fetchone()["status"] == "ASSESSED"

        # 6. Adjudicate APPROVED -> status becomes APPROVED
        with conn.transaction():
            cur.execute(
                f"""
                INSERT INTO decision (assessment_id, outcome)
                VALUES ({asm_id}, 'APPROVED') RETURNING decision_id;
                """
            )
            dec_id = cur.fetchone()["decision_id"]
        cur.execute(f"SELECT status FROM claim WHERE claim_id = {cid};")
        assert cur.fetchone()["status"] == "APPROVED"

        # 7. Disburse payment -> status becomes SETTLED
        with conn.transaction():
            cur.execute(
                f"""
                INSERT INTO payment (decision_id, amount_paid)
                VALUES ({dec_id}, 24000.00);
                """
            )
        cur.execute(f"SELECT status FROM claim WHERE claim_id = {cid};")
        assert cur.fetchone()["status"] == "SETTLED"
