from typing import List, Optional, Dict, Any
from datetime import date
from fastapi import APIRouter, HTTPException, Query
from backend.app.db import get_db
from backend.app.schemas.claim import (
    ClaimCreate, ClaimSubmitByPolicy, DocumentCreate, DocumentVerify,
    InspectionCreate, InvestigationCreate, InvestigationClose,
    AssessmentCreate, DecisionCreate, ClaimResponse, ClaimDetailResponse
)

router = APIRouter(tags=["Claims Workflow"])

# -----------------------------------------------------------------------------
# Claims Core CRUD & Listing
# -----------------------------------------------------------------------------

@router.get("/claims", response_model=List[ClaimResponse])
def list_claims(
    status: Optional[str] = Query(None, description="Filter by claim status"),
    employee_id: Optional[int] = Query(None, description="Filter by handling employee ID"),
    customer_id: Optional[int] = Query(None, description="Filter by customer ID"),
    agent_id: Optional[int] = Query(None, description="Filter by agent ID"),
    start_date: Optional[date] = Query(None, description="Filed date range start"),
    end_date: Optional[date] = Query(None, description="Filed date range end"),
    search: Optional[str] = Query(None, description="Search by policy number or claim ID"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0)
):
    with get_db() as conn:
        with conn.cursor() as cur:
            clauses = []
            params = []
            if status:
                clauses.append("c.status = %s")
                params.append(status)
            if employee_id:
                clauses.append("c.employee_id = %s")
                params.append(employee_id)
            if customer_id:
                clauses.append("p.customer_id = %s")
                params.append(customer_id)
            if agent_id:
                clauses.append("p.agent_id = %s")
                params.append(agent_id)
            if start_date:
                clauses.append("c.filed_date >= %s")
                params.append(start_date)
            if end_date:
                clauses.append("c.filed_date <= %s")
                params.append(end_date)
            if search:
                if search.isdigit():
                    clauses.append("(c.claim_id = %s OR p.policy_no ILIKE %s)")
                    params.extend([int(search), f"%{search}%"])
                else:
                    clauses.append("p.policy_no ILIKE %s")
                    params.append(f"%{search}%")

            where_str = f"WHERE {' AND '.join(clauses)}" if clauses else ""
            params.extend([limit, offset])

            cur.execute(
                f"""
                SELECT c.claim_id, c.incident_id, c.employee_id, c.filed_date,
                       c.claimed_amount, c.status,
                       e.name AS employee_name,
                       inc.incident_type,
                       p.policy_no
                FROM claim c
                JOIN employee e ON c.employee_id = e.employee_id
                JOIN incident inc ON c.incident_id = inc.incident_id
                JOIN asset ast ON inc.asset_id = ast.asset_id
                JOIN policy p ON ast.policy_no = p.policy_no
                {where_str}
                ORDER BY c.filed_date DESC, c.claim_id DESC
                LIMIT %s OFFSET %s;
                """,
                tuple(params)
            )
            return cur.fetchall()

@router.get("/claims/{claim_id}", response_model=ClaimDetailResponse)
def get_claim_detail(claim_id: int):
    with get_db() as conn:
        with conn.cursor() as cur:
            # 1. Core claim record
            cur.execute(
                """
                SELECT c.claim_id, c.incident_id, c.employee_id, c.filed_date, c.claimed_amount, c.status
                FROM claim c
                WHERE c.claim_id = %s;
                """,
                (claim_id,)
            )
            claim = cur.fetchone()
            if not claim:
                raise HTTPException(status_code=404, detail=f"Claim #{claim_id} not found")

            # 2. Incident & Asset & Policy & Customer details
            cur.execute(
                """
                SELECT inc.incident_id, inc.incident_date, inc.incident_type, inc.location,
                       ast.asset_id, ast.asset_type, ast.description AS asset_description, ast.value AS asset_value,
                       p.policy_no, p.start_date AS policy_start_date, p.end_date AS policy_end_date,
                       p.sum_insured, p.status AS policy_status, pt.type_name AS policy_type,
                       cust.customer_id, cust.name AS customer_name, cust.email AS customer_email, cust.phone AS customer_phone,
                       e.employee_id, e.name AS employee_name, e.role AS employee_role, e.branch AS employee_branch
                FROM claim c
                JOIN incident inc ON c.incident_id = inc.incident_id
                JOIN asset ast ON inc.asset_id = ast.asset_id
                JOIN policy p ON ast.policy_no = p.policy_no
                JOIN policy_type pt ON p.type_id = pt.type_id
                JOIN customer cust ON p.customer_id = cust.customer_id
                JOIN employee e ON c.employee_id = e.employee_id
                WHERE c.claim_id = %s;
                """,
                (claim_id,)
            )
            context = cur.fetchone()

            # 3. Eligibility Flag from R1 View
            cur.execute(
                """
                SELECT eligibility_status
                FROM v_claim_eligibility
                WHERE claim_id = %s;
                """,
                (claim_id,)
            )
            elig_row = cur.fetchone()
            eligibility_status = elig_row["eligibility_status"] if elig_row else "UNKNOWN"

            # 4. Evidentiary Documents
            cur.execute(
                """
                SELECT d.document_id, d.claim_id, d.doc_type, d.upload_date, d.verification_status,
                       d.verified_by, e.name AS verified_by_name
                FROM document d
                LEFT JOIN employee e ON d.verified_by = e.employee_id
                WHERE d.claim_id = %s
                ORDER BY d.document_id ASC;
                """,
                (claim_id,)
            )
            documents = cur.fetchall()

            # 5. Loss Inspections
            cur.execute(
                """
                SELECT insp.inspection_id, insp.claim_id, insp.employee_id, e.name AS adjuster_name,
                       insp.findings, insp.inspection_date
                FROM inspection insp
                JOIN employee e ON insp.employee_id = e.employee_id
                WHERE insp.claim_id = %s
                ORDER BY insp.inspection_id ASC;
                """,
                (claim_id,)
            )
            inspections = cur.fetchall()

            # 6. Special Investigations
            cur.execute(
                """
                SELECT investigation_id, claim_id, reason, outcome, opened_date, closed_date
                FROM investigation
                WHERE claim_id = %s
                ORDER BY investigation_id ASC;
                """,
                (claim_id,)
            )
            investigations = cur.fetchall()

            # 7. Loss Assessments
            cur.execute(
                """
                SELECT asm.assessment_id, asm.inspection_id, asm.investigation_id, asm.estimate_id,
                       asm.assessed_amount, asm.assessment_date
                FROM assessment asm
                JOIN inspection insp ON asm.inspection_id = insp.inspection_id
                WHERE insp.claim_id = %s
                ORDER BY asm.assessment_id ASC;
                """,
                (claim_id,)
            )
            assessments = cur.fetchall()

            # 8. Decision, Payment, and Rejection (if any)
            cur.execute(
                """
                SELECT d.decision_id, d.assessment_id, d.outcome, d.decision_date
                FROM decision d
                JOIN assessment asm ON d.assessment_id = asm.assessment_id
                JOIN inspection insp ON asm.inspection_id = insp.inspection_id
                WHERE insp.claim_id = %s;
                """,
                (claim_id,)
            )
            decision = cur.fetchone()

            payment = None
            rejection = None
            if decision:
                cur.execute(
                    "SELECT payment_id, decision_id, amount_paid, payment_date FROM payment WHERE decision_id = %s;",
                    (decision["decision_id"],)
                )
                payment = cur.fetchone()

                cur.execute(
                    "SELECT rejection_id, decision_id, reason FROM rejection WHERE decision_id = %s;",
                    (decision["decision_id"],)
                )
                rejection = cur.fetchone()

            # 9. Phase 2: Fraud Scoring Record
            cur.execute(
                """
                SELECT fraud_risk_score, risk_tier, risk_indicators,
                       days_since_policy_start, claimed_to_sum_insured_pct, repeat_claims_1yr
                FROM v_fraud_scoring
                WHERE claim_id = %s;
                """,
                (claim_id,)
            )
            fraud_scoring = cur.fetchone()

            # 10. Phase 2: Repair Estimates (Garages / Service Providers)
            cur.execute(
                """
                SELECT re.estimate_id, re.claim_id, re.provider_id, sp.name AS provider_name,
                       re.parts_cost, re.labor_cost, re.total_estimate, re.estimate_date, re.status
                FROM repair_estimate re
                JOIN service_provider sp ON re.provider_id = sp.provider_id
                WHERE re.claim_id = %s
                ORDER BY re.estimate_id DESC;
                """,
                (claim_id,)
            )
            repair_estimates = cur.fetchall()

            # 11. Phase 2: Status History Audit Trail
            cur.execute(
                """
                SELECT h.history_id, h.claim_id, h.old_status, h.new_status, h.changed_at,
                       h.changed_by, e.name AS employee_name, h.remarks
                FROM claim_status_history h
                LEFT JOIN employee e ON h.changed_by = e.employee_id
                WHERE h.claim_id = %s
                ORDER BY h.changed_at ASC, h.history_id ASC;
                """,
                (claim_id,)
            )
            status_history = cur.fetchall()

            return {
                "claim": claim,
                "incident": {
                    "incident_id": context["incident_id"],
                    "incident_date": context["incident_date"],
                    "incident_type": context["incident_type"],
                    "location": context["location"]
                },
                "asset": {
                    "asset_id": context["asset_id"],
                    "asset_type": context["asset_type"],
                    "description": context["asset_description"],
                    "value": context["asset_value"]
                },
                "policy": {
                    "policy_no": context["policy_no"],
                    "start_date": context["policy_start_date"],
                    "end_date": context["policy_end_date"],
                    "sum_insured": context["sum_insured"],
                    "status": context["policy_status"],
                    "type_name": context["policy_type"]
                },
                "customer": {
                    "customer_id": context["customer_id"],
                    "name": context["customer_name"],
                    "email": context["customer_email"],
                    "phone": context["customer_phone"]
                },
                "handling_employee": {
                    "employee_id": context["employee_id"],
                    "name": context["employee_name"],
                    "role": context["employee_role"],
                    "branch": context["employee_branch"]
                },
                "eligibility": {
                    "status": eligibility_status
                },
                "documents": documents,
                "inspections": inspections,
                "investigations": investigations,
                "assessments": assessments,
                "decision": decision,
                "payment": payment,
                "rejection": rejection,
                "fraud_scoring": fraud_scoring,
                "status_history": status_history,
                "repair_estimates": repair_estimates
            }

def _resolve_incident_id(cur, payload) -> int:
    if getattr(payload, "incident_id", None):
        return payload.incident_id

    policy_no = getattr(payload, "policy_no", None)
    if not policy_no:
        raise HTTPException(status_code=400, detail="Either incident_id or policy_no must be provided to file a claim.")

    cur.execute("SELECT policy_no, sum_insured FROM policy WHERE policy_no = %s;", (policy_no,))
    pol = cur.fetchone()
    if not pol:
        raise HTTPException(status_code=404, detail=f"Policy '{policy_no}' not found")

    cur.execute("SELECT asset_id FROM asset WHERE policy_no = %s LIMIT 1;", (policy_no,))
    ast = cur.fetchone()
    if ast:
        asset_id = ast["asset_id"]
    else:
        cur.execute(
            """
            INSERT INTO asset (policy_no, asset_type, description, value)
            VALUES (%s, 'General Insured Asset', %s, %s)
            RETURNING asset_id;
            """,
            (policy_no, f"Asset insured under policy {policy_no}", pol["sum_insured"])
        )
        asset_id = cur.fetchone()["asset_id"]

    f_date = payload.filed_date or date.today()
    i_date = getattr(payload, "incident_date", None) or f_date
    if i_date > f_date:
        i_date = f_date

    inc_type = getattr(payload, "incident_type", "Collision") or "Collision"
    loc = getattr(payload, "location", "Chennai") or "Chennai"

    cur.execute(
        """
        INSERT INTO incident (asset_id, incident_date, incident_type, location)
        VALUES (%s, %s, %s, %s)
        RETURNING incident_id;
        """,
        (asset_id, i_date, inc_type, loc)
    )
    return cur.fetchone()["incident_id"]

def _create_claim_record(cur, incident_id: int, employee_id: int, filed_date: date, claimed_amount: float):
    emp_id = employee_id or 1
    cur.execute("SELECT employee_id FROM employee WHERE employee_id = %s;", (emp_id,))
    if not cur.fetchone():
        cur.execute("SELECT employee_id FROM employee WHERE role = 'CLAIMS_OFFICER' LIMIT 1;")
        row = cur.fetchone()
        emp_id = row["employee_id"] if row else 1

    # Trigger T2 verifies filed_date >= incident_date
    cur.execute(
        """
        INSERT INTO claim (incident_id, employee_id, filed_date, claimed_amount, status)
        VALUES (%s, %s, %s, %s, 'SUBMITTED')
        RETURNING claim_id, incident_id, employee_id, filed_date, claimed_amount, status;
        """,
        (incident_id, emp_id, filed_date, claimed_amount)
    )
    return cur.fetchone()

@router.post("/claims", status_code=201)
def file_claim(payload: ClaimCreate):
    with get_db() as conn:
        with conn.cursor() as cur:
            incident_id = _resolve_incident_id(cur, payload)
            f_date = payload.filed_date or date.today()
            return _create_claim_record(cur, incident_id, payload.employee_id or 1, f_date, payload.claimed_amount)

@router.post("/claims/submit", status_code=201)
def submit_claim_by_policy(payload: ClaimSubmitByPolicy):
    with get_db() as conn:
        with conn.cursor() as cur:
            incident_id = _resolve_incident_id(cur, payload)
            f_date = payload.filed_date or date.today()
            return _create_claim_record(cur, incident_id, payload.employee_id or 1, f_date, payload.claimed_amount)

# -----------------------------------------------------------------------------
# Claim Workflow: Documents & Verification
# -----------------------------------------------------------------------------

@router.post("/claims/{claim_id}/documents", status_code=201)
def add_claim_document(claim_id: int, payload: DocumentCreate):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT claim_id FROM claim WHERE claim_id = %s;", (claim_id,))
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail=f"Claim #{claim_id} not found")

            v_status = payload.verification_status or "PENDING"
            # Trigger T7 auto-syncs claim.status to DOCUMENTS_PENDING if status is SUBMITTED
            cur.execute(
                """
                INSERT INTO document (claim_id, doc_type, upload_date, verification_status, verified_by)
                VALUES (%s, %s, CURRENT_DATE, %s, %s)
                RETURNING document_id, claim_id, doc_type, upload_date, verification_status, verified_by;
                """,
                (claim_id, payload.doc_type, v_status, payload.verified_by)
            )
            return cur.fetchone()

@router.patch("/documents/{document_id}/verify")
def verify_document(document_id: int, payload: DocumentVerify):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT document_id, claim_id FROM document WHERE document_id = %s;", (document_id,))
            doc = cur.fetchone()
            if not doc:
                raise HTTPException(status_code=404, detail=f"Document #{document_id} not found")

            # Verify employee exists and is claims officer/manager
            cur.execute("SELECT employee_id, role FROM employee WHERE employee_id = %s;", (payload.verified_by,))
            emp = cur.fetchone()
            if not emp:
                raise HTTPException(status_code=404, detail=f"Employee #{payload.verified_by} not found")

            cur.execute(
                """
                UPDATE document
                SET verification_status = %s, verified_by = %s
                WHERE document_id = %s
                RETURNING document_id, claim_id, doc_type, upload_date, verification_status, verified_by;
                """,
                (payload.verification_status, payload.verified_by, document_id)
            )
            return cur.fetchone()

# -----------------------------------------------------------------------------
# Claim Workflow: Inspections
# -----------------------------------------------------------------------------

@router.post("/claims/{claim_id}/inspections", status_code=201)
def record_inspection(claim_id: int, payload: InspectionCreate):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT claim_id FROM claim WHERE claim_id = %s;", (claim_id,))
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail=f"Claim #{claim_id} not found")

            idate = payload.inspection_date or date.today()
            # Trigger T7 auto-syncs claim.status to UNDER_INSPECTION
            cur.execute(
                """
                INSERT INTO inspection (claim_id, employee_id, findings, inspection_date)
                VALUES (%s, %s, %s, %s)
                RETURNING inspection_id, claim_id, employee_id, findings, inspection_date;
                """,
                (claim_id, payload.employee_id, payload.findings, idate)
            )
            return cur.fetchone()

# -----------------------------------------------------------------------------
# Claim Workflow: Investigations
# -----------------------------------------------------------------------------

@router.post("/claims/{claim_id}/investigations", status_code=201)
def open_investigation(claim_id: int, payload: InvestigationCreate):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT claim_id FROM claim WHERE claim_id = %s;", (claim_id,))
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail=f"Claim #{claim_id} not found")

            odate = payload.opened_date or date.today()
            # Trigger T7 auto-syncs claim.status to UNDER_INVESTIGATION
            cur.execute(
                """
                INSERT INTO investigation (claim_id, reason, outcome, opened_date, closed_date)
                VALUES (%s, %s, NULL, %s, NULL)
                RETURNING investigation_id, claim_id, reason, outcome, opened_date, closed_date;
                """,
                (claim_id, payload.reason, odate)
            )
            return cur.fetchone()

@router.patch("/investigations/{investigation_id}/close")
def close_investigation(investigation_id: int, payload: InvestigationClose):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT investigation_id, claim_id FROM investigation WHERE investigation_id = %s;", (investigation_id,))
            inv = cur.fetchone()
            if not inv:
                raise HTTPException(status_code=404, detail=f"Investigation #{investigation_id} not found")

            cdate = payload.closed_date or date.today()
            cur.execute(
                """
                UPDATE investigation
                SET outcome = %s, closed_date = %s
                WHERE investigation_id = %s
                RETURNING investigation_id, claim_id, reason, outcome, opened_date, closed_date;
                """,
                (payload.outcome, cdate, investigation_id)
            )
            return cur.fetchone()

# -----------------------------------------------------------------------------
# Claim Workflow: Assessments
# -----------------------------------------------------------------------------

@router.post("/claims/{claim_id}/assessments", status_code=201)
def create_assessment(claim_id: int, payload: AssessmentCreate):
    with get_db() as conn:
        with conn.cursor() as cur:
            # Trigger T3 verifies assessment investigation matches inspection claim
            # Trigger fn_check_assessment_estimate_match validates estimate match and amount ceiling
            adate = payload.assessment_date or date.today()
            cur.execute(
                """
                INSERT INTO assessment (inspection_id, investigation_id, estimate_id, assessed_amount, assessment_date)
                VALUES (%s, %s, %s, %s, %s)
                RETURNING assessment_id, inspection_id, investigation_id, estimate_id, assessed_amount, assessment_date;
                """,
                (payload.inspection_id, payload.investigation_id, payload.estimate_id, payload.assessed_amount, adate)
            )
            # Trigger T7 auto-syncs claim.status to ASSESSED
            return cur.fetchone()

# -----------------------------------------------------------------------------
# Claim Workflow: Decision (Approve / Reject + Payment / Rejection in ONE Transaction)
# -----------------------------------------------------------------------------

@router.post("/assessments/{assessment_id}/decision", status_code=201)
def adjudicate_assessment(assessment_id: int, payload: DecisionCreate):
    with get_db() as conn:
        with conn.cursor() as cur:
            # Check assessment exists
            cur.execute(
                """
                SELECT a.assessment_id, a.assessed_amount, insp.claim_id, p.sum_insured
                FROM assessment a
                JOIN inspection insp ON a.inspection_id = insp.inspection_id
                JOIN claim c ON insp.claim_id = c.claim_id
                JOIN incident inc ON c.incident_id = inc.incident_id
                JOIN asset ast ON inc.asset_id = ast.asset_id
                JOIN policy p ON ast.policy_no = p.policy_no
                WHERE a.assessment_id = %s;
                """,
                (assessment_id,)
            )
            asm_info = cur.fetchone()
            if not asm_info:
                raise HTTPException(status_code=404, detail=f"Assessment #{assessment_id} not found")

            # Check decision doesn't already exist
            cur.execute("SELECT decision_id FROM decision WHERE assessment_id = %s;", (assessment_id,))
            if cur.fetchone():
                raise HTTPException(status_code=400, detail=f"Assessment #{assessment_id} already has a decision")

            ddate = payload.decision_date or date.today()

            # 1. Insert Decision (Trigger T4 verifies NO open investigations exist)
            # Trigger T7 auto-syncs claim.status to APPROVED or REJECTED
            cur.execute(
                """
                INSERT INTO decision (assessment_id, outcome, decision_date)
                VALUES (%s, %s, %s)
                RETURNING decision_id, assessment_id, outcome, decision_date;
                """,
                (assessment_id, payload.outcome, ddate)
            )
            decision = cur.fetchone()
            dec_id = decision["decision_id"]

            result = {"decision": decision, "payment": None, "rejection": None}

            # 2. Process either Payment or Rejection in the SAME transaction
            if payload.outcome == "APPROVED":
                # Determine amount to pay
                max_payable = min(float(asm_info["assessed_amount"]), float(asm_info["sum_insured"]))
                amount_to_pay = payload.amount_paid if payload.amount_paid is not None else max_payable
                if amount_to_pay <= 0:
                    amount_to_pay = max_payable

                # Insert payment (Trigger T5 checks APPROVED, T6 checks <= LEAST(assessed, sum_insured), T7 sets SETTLED)
                cur.execute(
                    """
                    INSERT INTO payment (decision_id, amount_paid, payment_date)
                    VALUES (%s, %s, %s)
                    RETURNING payment_id, decision_id, amount_paid, payment_date;
                    """,
                    (dec_id, amount_to_pay, ddate)
                )
                result["payment"] = cur.fetchone()

            elif payload.outcome == "REJECTED":
                reason = payload.reason or "Loss not covered under policy terms"
                # Insert rejection (Trigger T5 checks REJECTED & no payment)
                cur.execute(
                    """
                    INSERT INTO rejection (decision_id, reason)
                    VALUES (%s, %s)
                    RETURNING rejection_id, decision_id, reason;
                    """,
                    (dec_id, reason)
                )
                result["rejection"] = cur.fetchone()

            return result
