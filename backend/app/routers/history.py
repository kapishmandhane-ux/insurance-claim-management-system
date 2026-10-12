"""
Claim Status History Router.
Retrieves immutable chronological audit logs of claim workflow state transitions.
Uses raw SQL operations.
"""

from typing import List
from fastapi import APIRouter, HTTPException
from backend.app.db import get_db
from backend.app.schemas.history import StatusHistoryResponse

router = APIRouter(tags=["Claim Status History Audit Trail"])

@router.get("/claims/{claim_id}/history", response_model=List[StatusHistoryResponse])
def get_claim_status_history(claim_id: int):
    """Retrieve complete chronological audit log of status transitions for a claim."""
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT claim_id FROM claim WHERE claim_id = %s", (claim_id,))
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail=f"Claim {claim_id} not found")

            cur.execute(
                """
                SELECT h.history_id, h.claim_id, h.old_status, h.new_status, h.changed_at,
                       h.changed_by, e.name AS employee_name, h.remarks
                FROM claim_status_history h
                LEFT JOIN employee e ON h.changed_by = e.employee_id
                WHERE h.claim_id = %s
                ORDER BY h.changed_at ASC, h.history_id ASC
                """,
                (claim_id,)
            )
            return cur.fetchall()
