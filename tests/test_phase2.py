"""
Phase 2 Test Suite:
1. Status History Audit Trail & Triggers
2. Service Provider Network & Repair Estimates Constraints
3. Role-Based Access Control (Authentication & RBAC)
4. SLA & Turnaround Reports
5. Fraud Risk Scoring Analysis
6. API Pagination
"""

import pytest
from datetime import date
from decimal import Decimal
from fastapi.testclient import TestClient

def test_auth_login_success(client: TestClient):
    """Verify role-based login generates valid bearer token."""
    response = client.post("/auth/login", json={
        "username": "manager1",
        "password": "manager123"
    })
    assert response.status_code == 200
    data = response.json()
    assert data["role"] == "MANAGER"
    assert data["username"] == "manager1"
    assert "token" in data
    assert data["token"] is not None

def test_auth_login_invalid_password(client: TestClient):
    """Verify invalid credentials return 401 Unauthorized."""
    response = client.post("/auth/login", json={
        "username": "manager1",
        "password": "wrongpassword"
    })
    assert response.status_code == 401
    assert "Invalid username or password" in response.json()["detail"]

def test_auth_profile_with_token(client: TestClient):
    """Verify /auth/me decodes bearer token correctly."""
    login_res = client.post("/auth/login", json={
        "username": "officer1",
        "password": "officer123"
    })
    token = login_res.json()["token"]

    me_res = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_res.status_code == 200
    assert me_res.json()["role"] == "CLAIMS_OFFICER"
    assert me_res.json()["username"] == "officer1"

def test_claim_status_history_trigger_on_file(client: TestClient):
    """Verify claim creation automatically writes initial state to claim_status_history."""
    # Create an incident to claim against
    inc_res = client.post("/incidents", json={
        "asset_id": 1,
        "incident_date": str(date.today()),
        "incident_type": "Collision",
        "location": "Vellore Main Road"
    })
    assert inc_res.status_code == 201
    incident_id = inc_res.json()["incident_id"]

    claim_res = client.post("/claims", json={
        "incident_id": incident_id,
        "employee_id": 1,
        "claimed_amount": 25000.0,
        "filed_date": str(date.today())
    })
    assert claim_res.status_code == 201
    claim_id = claim_res.json()["claim_id"]

    # Check status history
    hist_res = client.get(f"/claims/{claim_id}/history")
    assert hist_res.status_code == 200
    history = hist_res.json()
    assert len(history) >= 1
    initial_event = history[0]
    assert initial_event["old_status"] is None
    assert initial_event["new_status"] == "SUBMITTED"
    assert initial_event["claim_id"] == claim_id

def test_claim_status_history_on_workflow_progression(client: TestClient):
    """Verify status updates in workflow automatically append history rows."""
    # Create incident and claim
    inc_res = client.post("/incidents", json={
        "asset_id": 1,
        "incident_date": str(date.today()),
        "incident_type": "Theft",
        "location": "Chennai Central"
    })
    incident_id = inc_res.json()["incident_id"]

    claim_res = client.post("/claims", json={
        "incident_id": incident_id,
        "employee_id": 1,
        "claimed_amount": 18000.0,
        "filed_date": str(date.today())
    })
    claim_id = claim_res.json()["claim_id"]

    # Add inspection (Trigger T7 moves status to UNDER_INSPECTION)
    insp_res = client.post(f"/claims/{claim_id}/inspections", json={
        "employee_id": 2,
        "findings": "Physical damage confirmed to rear fender and taillights."
    })
    assert insp_res.status_code == 201

    # Check status history has recorded both transitions
    hist_res = client.get(f"/claims/{claim_id}/history")
    assert hist_res.status_code == 200
    history = hist_res.json()
    assert len(history) >= 2
    assert history[0]["new_status"] == "SUBMITTED"
    assert history[1]["old_status"] == "SUBMITTED"
    assert history[1]["new_status"] == "UNDER_INSPECTION"

def test_service_provider_and_repair_estimate_workflow(client: TestClient):
    """Verify garage creation and repair estimate total generation."""
    import time
    unique_lic = f"GAR-TEST-{int(time.time() * 1000)}"
    prov_res = client.post("/service-providers", json={
        "name": "Speedy Auto Fix Hub",
        "provider_type": "GARAGE",
        "license_no": unique_lic,
        "city": "Vellore",
        "contact": "+91 99887 76655",
        "is_network_partner": True
    })
    assert prov_res.status_code == 201
    prov_id = prov_res.json()["provider_id"]

    # Submit repair estimate
    est_res = client.post("/claims/1/estimates", json={
        "provider_id": prov_id,
        "parts_cost": 15000.0,
        "labor_cost": 5000.0,
        "status": "APPROVED"
    })
    assert est_res.status_code == 201
    est_data = est_res.json()
    assert float(est_data["parts_cost"]) == 15000.0
    assert float(est_data["labor_cost"]) == 5000.0
    # Generated column parts + labor
    assert float(est_data["total_estimate"]) == 20000.0

def test_assessment_estimate_mismatch_rejected(client: TestClient, conn):
    """Verify assessment fails if linked repair estimate exceeds total estimate."""
    # Find an inspection for claim 1
    with conn.cursor() as cur:
        cur.execute("SELECT inspection_id FROM inspection WHERE claim_id = 1 LIMIT 1;")
        insp = cur.fetchone()
        insp_id = insp["inspection_id"]

        # Insert a small estimate for claim 1
        cur.execute("""
            INSERT INTO repair_estimate (claim_id, provider_id, parts_cost, labor_cost, status)
            VALUES (1, 1, 500.00, 500.00, 'APPROVED')
            RETURNING estimate_id, total_estimate;
        """)
        est = cur.fetchone()
        est_id = est["estimate_id"]
        conn.commit()

    # Try creating assessment with assessed_amount = 5000 (> total_estimate 1000)
    res = client.post("/claims/1/assessments", json={
        "inspection_id": insp_id,
        "estimate_id": est_id,
        "assessed_amount": 5000.0
    })
    assert res.status_code == 400
    assert "cannot exceed the authorized repair estimate total" in res.json()["detail"]

def test_sla_turnaround_report(client: TestClient):
    """Verify SLA report returns computed turnaround metrics and status flags."""
    res = client.get("/reports/sla")
    assert res.status_code == 200
    data = res.json()
    assert "data" in data
    assert len(data["data"]) > 0
    row = data["data"][0]
    assert "days_filing_to_inspection" in row
    assert "sla_status" in row
    assert row["sla_status"] in ("WITHIN_SLA", "AT_RISK", "BREACHED")

def test_stage_duration_analysis_report(client: TestClient):
    """Verify stage duration report returns statistical days per stage."""
    res = client.get("/reports/stage-durations")
    assert res.status_code == 200
    data = res.json()
    assert "data" in data
    assert len(data["data"]) > 0
    row = data["data"][0]
    assert "workflow_stage" in row
    assert "avg_duration_days" in row
    assert "transition_count" in row

def test_fraud_scoring_report(client: TestClient):
    """Verify fraud scoring report calculates risk scores and categorization."""
    res = client.get("/reports/fraud-scoring")
    assert res.status_code == 200
    data = res.json()
    assert "data" in data
    assert len(data["data"]) > 0
    row = data["data"][0]
    assert "fraud_risk_score" in row
    assert 0 <= row["fraud_risk_score"] <= 100
    assert row["risk_tier"] in ("LOW", "MEDIUM", "HIGH", "CRITICAL")
    assert "risk_indicators" in row

def test_claim_pagination(client: TestClient):
    """Verify pagination limit and offset parameters work correctly."""
    res1 = client.get("/claims?limit=5&offset=0")
    assert res1.status_code == 200
    items1 = res1.json()
    assert len(items1) <= 5

    res2 = client.get("/claims?limit=5&offset=5")
    assert res2.status_code == 200
    items2 = res2.json()
    assert len(items2) <= 5

    # Check distinct pages
    ids1 = {c["claim_id"] for c in items1}
    ids2 = {c["claim_id"] for c in items2}
    assert ids1.isdisjoint(ids2)
