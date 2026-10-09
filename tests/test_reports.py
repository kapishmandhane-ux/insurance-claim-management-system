"""
Tests validating all 9 analytical SQL reports (R1 through R9).
Asserts that each report returns expected rows and honors edge cases.
"""

import pytest

def test_r1_claim_eligibility(client):
    """R1: v_claim_eligibility evaluates temporal validity and sum insured limits."""
    res = client.get("/reports/v_claim_eligibility")
    assert res.status_code == 200
    data = res.json()["data"]
    assert len(data) > 0
    statuses = {r["eligibility_status"] for r in data}
    assert "ELIGIBLE" in statuses
    assert "INELIGIBLE - Policy expired" in statuses
    assert "REVIEW - Exceeds coverage" in statuses

def test_r2_rejected_claim_analysis(client):
    """R2: v_rejected_claim_analysis groups rejected claims by handling officer and rejection reason."""
    res = client.get("/reports/v_rejected_claim_analysis")
    assert res.status_code == 200
    data = res.json()["data"]
    assert len(data) > 0
    # Every row must have a rejection reason and non-zero count
    for r in data:
        assert r["rejection_reason"] is not None
        assert r["rejection_count"] > 0
        assert r["handling_employee_id"] is not None

def test_r3_agent_performance_includes_zero_premium_agent(client):
    """R3: v_agent_performance uses LEFT JOIN and does NOT filter out agents with 0 sales."""
    res = client.get("/reports/v_agent_performance")
    assert res.status_code == 200
    data = res.json()["data"]
    assert len(data) == 15  # All 15 agents must be present
    # Check for Agent 15 with 0 sales
    agent_15 = next((a for a in data if a["agent_id"] == 15), None)
    assert agent_15 is not None
    assert agent_15["policies_sold"] == 0
    assert float(agent_15["premium_collected"]) == 0.0

def test_r4_premium_collection(client):
    """R4: v_premium_collection aggregates inflows by month, policy type, and payment mode."""
    res = client.get("/reports/v_premium_collection")
    assert res.status_code == 200
    data = res.json()["data"]
    assert len(data) > 0
    # Check that payment modes and policy types exist
    modes = {r["payment_mode"] for r in data}
    assert "CASH" in modes or "CARD" in modes or "UPI" in modes

def test_r5_claims_pending_documents(client):
    """R5: v_claims_pending_documents returns claims obstructed by unverified documents."""
    res = client.get("/reports/v_claims_pending_documents")
    assert res.status_code == 200
    data = res.json()["data"]
    assert len(data) > 0
    # Edge-case Claim 3 must appear here
    claim_3 = next((c for c in data if c["claim_id"] == 3), None)
    assert claim_3 is not None
    assert claim_3["pending_documents"] >= 1 or claim_3["rejected_documents"] >= 1

def test_r6_claims_awaiting_inspection(client):
    """R6: fn_claims_awaiting_inspection parameterised SLA check."""
    # Test default 7 days
    res7 = client.get("/reports/v_claims_awaiting_inspection?days=7")
    assert res7.status_code == 200
    data7 = res7.json()["data"]
    assert len(data7) > 0
    for c in data7:
        assert c["days_waiting"] >= 7

    # Test 30 days
    res30 = client.get("/reports/v_claims_awaiting_inspection?days=30")
    assert res30.status_code == 200
    data30 = res30.json()["data"]
    for c in data30:
        assert c["days_waiting"] >= 30

def test_r7_investigation_vs_decision(client):
    """R7: v_investigation_vs_decision cross-tabulation includes fraud confirmed outcome."""
    res = client.get("/reports/v_investigation_vs_decision")
    assert res.status_code == 200
    data = res.json()["data"]
    assert len(data) > 0
    # Check fraud confirmed row
    fraud_row = next((r for r in data if "Fraud confirmed" in r["investigation_outcome"]), None)
    assert fraud_row is not None
    assert fraud_row["decision_outcome"] == "REJECTED"
    assert fraud_row["claim_count"] >= 1

def test_r8_filtered_views(client):
    """R8: v_expired_policy_claims and v_claims_exceeding_coverage filter over R1."""
    # R8.1 Expired policy claims
    res_exp = client.get("/reports/v_expired_policy_claims")
    assert res_exp.status_code == 200
    exp_data = res_exp.json()["data"]
    assert len(exp_data) > 0
    for r in exp_data:
        assert r["eligibility_status"] == "INELIGIBLE - Policy expired"

    # R8.2 Claims exceeding coverage
    res_cov = client.get("/reports/v_claims_exceeding_coverage")
    assert res_cov.status_code == 200
    cov_data = res_cov.json()["data"]
    assert len(cov_data) > 0
    for r in cov_data:
        assert r["eligibility_status"] == "REVIEW - Exceeds coverage"

def test_r9_derived_policy_status_and_refresh(client):
    """R9: v_policy_status_derived and refresh_policy_status() procedure."""
    # Check view with sufficient limit
    res = client.get("/reports/v_policy_status_derived?limit=500")
    assert res.status_code == 200
    data = res.json()["data"]
    assert res.json()["total_rows"] >= 400
    assert len(data) >= 400
    statuses = {r["derived_status"] for r in data}
    assert "ACTIVE" in statuses
    assert "EXPIRED" in statuses or "LAPSED" in statuses

    # Test operational refresh
    refresh_res = client.post("/reports/refresh-policy-status")
    assert refresh_res.status_code == 200
    assert "policies_updated" in refresh_res.json()
