from typing import List, Optional, Dict, Any
from datetime import date
from fastapi import APIRouter, HTTPException, Query
from backend.app.db import get_db
from backend.app.schemas.policy import (
    PolicyCreate, PolicyUpdate, PolicyResponse,
    PremiumPaymentCreate, BeneficiaryCreate
)

router = APIRouter(prefix="/policies", tags=["Policies"])

@router.get("", response_model=List[PolicyResponse])
def list_policies(
    status: Optional[str] = Query(None, description="Filter by status (ACTIVE/EXPIRED/LAPSED/CANCELLED)"),
    customer_id: Optional[int] = Query(None, description="Filter by customer ID"),
    agent_id: Optional[int] = Query(None, description="Filter by agent ID"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0)
):
    with get_db() as conn:
        with conn.cursor() as cur:
            clauses = []
            params = []
            if status:
                clauses.append("status = %s")
                params.append(status)
            if customer_id:
                clauses.append("customer_id = %s")
                params.append(customer_id)
            if agent_id:
                clauses.append("agent_id = %s")
                params.append(agent_id)

            where_str = f"WHERE {' AND '.join(clauses)}" if clauses else ""
            params.extend([limit, offset])

            cur.execute(
                f"""
                SELECT policy_no, customer_id, agent_id, type_id, start_date, end_date, sum_insured, status
                FROM policy
                {where_str}
                ORDER BY policy_no ASC
                LIMIT %s OFFSET %s;
                """,
                tuple(params)
            )
            return cur.fetchall()

@router.get("/{policy_no}")
def get_policy(policy_no: str) -> Dict[str, Any]:
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT p.policy_no, p.customer_id, c.name AS customer_name,
                       p.agent_id, ag.name AS agent_name,
                       p.type_id, pt.type_name,
                       p.start_date, p.end_date, p.sum_insured, p.status
                FROM policy p
                JOIN customer c ON p.customer_id = c.customer_id
                JOIN agent ag ON p.agent_id = ag.agent_id
                JOIN policy_type pt ON p.type_id = pt.type_id
                WHERE p.policy_no = %s;
                """,
                (policy_no,)
            )
            policy = cur.fetchone()
            if not policy:
                raise HTTPException(status_code=404, detail=f"Policy {policy_no} not found")

            # Fetch beneficiaries
            cur.execute("SELECT beneficiary_id, name, relationship, share_percent FROM beneficiary WHERE policy_no = %s ORDER BY beneficiary_id;", (policy_no,))
            beneficiaries = cur.fetchall()

            # Fetch premium payments
            cur.execute("SELECT premium_id, payment_date, amount, mode FROM premium_payment WHERE policy_no = %s ORDER BY payment_date DESC;", (policy_no,))
            payments = cur.fetchall()

            # Fetch assets
            cur.execute("SELECT asset_id, asset_type, description, value FROM asset WHERE policy_no = %s ORDER BY asset_id;", (policy_no,))
            assets = cur.fetchall()

            return {
                "policy": policy,
                "beneficiaries": beneficiaries,
                "premium_payments": payments,
                "assets": assets
            }

@router.post("", response_model=PolicyResponse, status_code=201)
def create_policy(payload: PolicyCreate):
    with get_db() as conn:
        with conn.cursor() as cur:
            # Generate next policy number from sequence
            cur.execute("SELECT nextval('policy_no_seq') AS seq;")
            seq_val = cur.fetchone()["seq"]
            year = payload.start_date.year
            policy_no = f"POL-{year}-{seq_val:06d}"

            cur.execute(
                """
                INSERT INTO policy (policy_no, customer_id, agent_id, type_id, start_date, end_date, sum_insured, status)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                RETURNING policy_no, customer_id, agent_id, type_id, start_date, end_date, sum_insured, status;
                """,
                (
                    policy_no, payload.customer_id, payload.agent_id, payload.type_id,
                    payload.start_date, payload.end_date, payload.sum_insured, payload.status or "ACTIVE"
                )
            )
            created_policy = cur.fetchone()

            # Ensure an insured asset record exists immediately for this policy contract
            cur.execute(
                """
                INSERT INTO asset (policy_no, asset_type, description, value)
                VALUES (%s, 'Covered Asset', %s, %s);
                """,
                (policy_no, f"Insurable asset under policy contract {policy_no}", payload.sum_insured)
            )

            return created_policy

@router.post("/{policy_no}/premium-payments", status_code=201)
def record_premium_payment(policy_no: str, payload: PremiumPaymentCreate):
    with get_db() as conn:
        with conn.cursor() as cur:
            # Check policy exists
            cur.execute("SELECT policy_no FROM policy WHERE policy_no = %s;", (policy_no,))
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail=f"Policy {policy_no} not found")

            p_date = payload.payment_date or date.today()
            cur.execute(
                """
                INSERT INTO premium_payment (policy_no, payment_date, amount, mode)
                VALUES (%s, %s, %s, %s)
                RETURNING premium_id, policy_no, payment_date, amount, mode;
                """,
                (policy_no, p_date, payload.amount, payload.mode)
            )
            return cur.fetchone()

@router.post("/{policy_no}/beneficiaries", status_code=201)
def add_beneficiary(policy_no: str, payload: BeneficiaryCreate):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT policy_no FROM policy WHERE policy_no = %s;", (policy_no,))
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail=f"Policy {policy_no} not found")

            # Insertion invokes Trigger T1 (checks cumulative shares <= 100%)
            cur.execute(
                """
                INSERT INTO beneficiary (policy_no, name, relationship, share_percent)
                VALUES (%s, %s, %s, %s)
                RETURNING beneficiary_id, policy_no, name, relationship, share_percent;
                """,
                (policy_no, payload.name, payload.relationship, payload.share_percent)
            )
            return cur.fetchone()
