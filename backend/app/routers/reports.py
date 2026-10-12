from typing import Optional, List, Dict, Any
from fastapi import APIRouter, HTTPException, Query
from backend.app.db import get_db

router = APIRouter(prefix="/reports", tags=["Analytical Reports"])

REPORT_MAP = {
    # Normalized canonical keys
    "r1": "v_claim_eligibility",
    "claim-eligibility": "v_claim_eligibility",
    "v_claim_eligibility": "v_claim_eligibility",

    "r2": "v_rejected_claim_analysis",
    "rejected-claim-analysis": "v_rejected_claim_analysis",
    "v_rejected_claim_analysis": "v_rejected_claim_analysis",

    "r3": "v_agent_performance",
    "agent-performance": "v_agent_performance",
    "v_agent_performance": "v_agent_performance",

    "r4": "v_premium_collection",
    "premium-collection": "v_premium_collection",
    "v_premium_collection": "v_premium_collection",

    "r5": "v_claims_pending_documents",
    "claims-pending-documents": "v_claims_pending_documents",
    "v_claims_pending_documents": "v_claims_pending_documents",

    "r6": "v_claims_awaiting_inspection",
    "claims-awaiting-inspection": "v_claims_awaiting_inspection",
    "v_claims_awaiting_inspection": "v_claims_awaiting_inspection",

    "r7": "v_investigation_vs_decision",
    "investigation-vs-decision": "v_investigation_vs_decision",
    "v_investigation_vs_decision": "v_investigation_vs_decision",

    "r8_expired": "v_expired_policy_claims",
    "expired-policy-claims": "v_expired_policy_claims",
    "v_expired_policy_claims": "v_expired_policy_claims",

    "r8_coverage": "v_claims_exceeding_coverage",
    "claims-exceeding-coverage": "v_claims_exceeding_coverage",
    "v_claims_exceeding_coverage": "v_claims_exceeding_coverage",

    "r9": "v_policy_status_derived",
    "policy-status-derived": "v_policy_status_derived",
    "v_policy_status_derived": "v_policy_status_derived",

    # Phase 2 Advanced Reports
    "sla": "v_claim_turnaround_sla",
    "turnaround-sla": "v_claim_turnaround_sla",
    "v_claim_turnaround_sla": "v_claim_turnaround_sla",

    "stage-durations": "v_stage_duration_analysis",
    "v_stage_duration_analysis": "v_stage_duration_analysis",

    "fraud-scoring": "v_fraud_scoring",
    "fraud": "v_fraud_scoring",
    "v_fraud_scoring": "v_fraud_scoring",
}

REPORT_METADATA = {
    "v_claim_eligibility": {
        "title": "R1: Claim Eligibility & Compliance Report",
        "description": "Evaluates policy active window and coverage limits per claim.",
        "sql": "SELECT * FROM v_claim_eligibility;"
    },
    "v_rejected_claim_analysis": {
        "title": "R2: Rejected Claim Root Cause Analysis",
        "description": "CTE grouping rejected claims by handling claims officer and rejection reason.",
        "sql": "SELECT * FROM v_rejected_claim_analysis;"
    },
    "v_agent_performance": {
        "title": "R3: Agent Sales Performance & Revenue Ranking",
        "description": "Uses LEFT JOIN and DENSE_RANK() window function to track sales without filtering zero-premium agents.",
        "sql": "SELECT * FROM v_agent_performance;"
    },
    "v_premium_collection": {
        "title": "R4: Premium Inflow Matrix",
        "description": "Aggregates revenue receipts by calendar month, insurance product line, and payment channel.",
        "sql": "SELECT * FROM v_premium_collection;"
    },
    "v_claims_pending_documents": {
        "title": "R5: Claims Awaiting Document Verification",
        "description": "Nested query identifying claims held up by pending or rejected documents.",
        "sql": "SELECT * FROM v_claims_pending_documents;"
    },
    "v_claims_awaiting_inspection": {
        "title": "R6: SLA Breach: Claims Awaiting Adjuster Inspection",
        "description": "Parameterised inspection backlog function assessing claims waiting beyond SLA threshold.",
        "sql": "SELECT * FROM fn_claims_awaiting_inspection(%s);"
    },
    "v_investigation_vs_decision": {
        "title": "R7: Forensic Investigation vs Final Adjudication",
        "description": "Cross-tabulation comparing special fraud investigation conclusions with claim decisions.",
        "sql": "SELECT * FROM v_investigation_vs_decision;"
    },
    "v_expired_policy_claims": {
        "title": "R8.1: Claims Filed for Expired Policies",
        "description": "Filtered view isolating incidents occurring subsequent to policy expiration.",
        "sql": "SELECT * FROM v_expired_policy_claims;"
    },
    "v_claims_exceeding_coverage": {
        "title": "R8.2: Claims Exceeding Sum Insured Limit",
        "description": "Filtered view isolating claims where demanded indemnification surpasses policy sum insured.",
        "sql": "SELECT * FROM v_claims_exceeding_coverage;"
    },
    "v_policy_status_derived": {
        "title": "R9: Dynamically Derived Policy Health Status",
        "description": "Evaluates expiration dates and premium payment gaps to derive ACTIVE, EXPIRED, or LAPSED status.",
        "sql": "SELECT * FROM v_policy_status_derived;"
    },
    "v_claim_turnaround_sla": {
        "title": "Phase 2: Claim Turnaround & SLA Breach Analysis",
        "description": "Tracks elapsed duration between filing, inspection, assessment, decision, and payment with SLA violation flags.",
        "sql": "SELECT * FROM v_claim_turnaround_sla;"
    },
    "v_stage_duration_analysis": {
        "title": "Phase 2: Lifecycle Workflow Stage Duration Statistics",
        "description": "Calculates transition counts, min, max, and average days claims spend in each lifecycle workflow stage.",
        "sql": "SELECT * FROM v_stage_duration_analysis;"
    },
    "v_fraud_scoring": {
        "title": "Phase 2: Forensic Multi-Factor Fraud Risk Scoring",
        "description": "Evaluates early loss inception, severity ratios, claim frequency, and document integrity to compute risk scores (0-100).",
        "sql": "SELECT * FROM v_fraud_scoring;"
    }
}

@router.get("")
def list_available_reports():
    """List metadata for all reports available in the system."""
    return [
        {"key": view, **meta}
        for view, meta in REPORT_METADATA.items()
    ]

@router.get("/{report_name}")
def get_report(
    report_name: str,
    days: int = Query(7, ge=1, le=365, description="SLA days threshold for R6 claims-awaiting-inspection"),
    limit: int = Query(100, ge=1, le=1000),
    offset: int = Query(0, ge=0)
) -> Dict[str, Any]:
    norm_name = report_name.lower().strip()
    view_name = REPORT_MAP.get(norm_name)
    if not view_name:
        raise HTTPException(
            status_code=404,
            detail=f"Report '{report_name}' not found. Available reports: {', '.join(sorted(set(REPORT_MAP.values())))}"
        )

    with get_db() as conn:
        with conn.cursor() as cur:
            if view_name == "v_claims_awaiting_inspection":
                cur.execute(
                    "SELECT * FROM fn_claims_awaiting_inspection(%s) LIMIT %s OFFSET %s;",
                    (days, limit, offset)
                )
                rows = cur.fetchall()
                cur.execute("SELECT COUNT(*) AS total FROM fn_claims_awaiting_inspection(%s);", (days,))
                total = cur.fetchone()["total"]
            else:
                cur.execute(
                    f"SELECT * FROM {view_name} LIMIT %s OFFSET %s;",
                    (limit, offset)
                )
                rows = cur.fetchall()
                cur.execute(f"SELECT COUNT(*) AS total FROM {view_name};")
                total = cur.fetchone()["total"]

            meta = REPORT_METADATA.get(view_name, {})
            return {
                "report_key": view_name,
                "title": meta.get("title", view_name),
                "description": meta.get("description", ""),
                "total_rows": total,
                "limit": limit,
                "offset": offset,
                "data": rows
            }

@router.post("/refresh-policy-status")
def trigger_refresh_policy_status():
    """Invokes refresh_policy_status() function to update policy.status dynamically."""
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT refresh_policy_status() AS updated_count;")
            res = cur.fetchone()
            return {
                "message": "Policy statuses successfully updated to derived states",
                "policies_updated": res["updated_count"]
            }
