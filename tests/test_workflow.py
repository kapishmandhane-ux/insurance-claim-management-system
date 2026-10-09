import pytest
import uuid

def test_full_happy_path_workflow(client, conn):
    """
    Executes full happy-path lifecycle:
    Customer -> Policy -> Asset -> Incident -> Claim -> Document -> Inspection -> Assessment -> Approve -> Payment.
    """
    unique_email = f"kavya.{uuid.uuid4().hex[:8]}@example.com"
    # 1. Customer
    cust_res = client.post("/customers", json={
        "name": "Kavya Venkataraman",
        "phone": "+91 99401 23456",
        "email": unique_email,
        "address": "42 Anna Salai, Chennai"
    })
    assert cust_res.status_code == 201
    cust_id = cust_res.json()["customer_id"]

    # 2. Policy
    pol_res = client.post("/policies", json={
        "customer_id": cust_id,
        "agent_id": 1,
        "type_id": 1,
        "start_date": "2025-01-01",
        "end_date": "2026-01-01",
        "sum_insured": 500000.00
    })
    assert pol_res.status_code == 201
    pol_no = pol_res.json()["policy_no"]

    # 3. Asset
    asset_res = client.post("/assets", json={
        "policy_no": pol_no,
        "asset_type": "Vehicle",
        "description": "Honda City 2024 TN-01-XY-9999",
        "value": 500000.00
    })
    assert asset_res.status_code == 201
    asset_id = asset_res.json()["asset_id"]

    # 4. Incident
    inc_res = client.post("/incidents", json={
        "asset_id": asset_id,
        "incident_date": "2025-03-10",
        "incident_type": "Collision",
        "location": "GST Road, Chennai"
    })
    assert inc_res.status_code == 201
    inc_id = inc_res.json()["incident_id"]

    # 5. File Claim
    claim_res = client.post("/claims", json={
        "incident_id": inc_id,
        "employee_id": 1,
        "claimed_amount": 65000.00,
        "filed_date": "2025-03-12"
    })
    assert claim_res.status_code == 201
    claim_id = claim_res.json()["claim_id"]
    assert claim_res.json()["status"] == "SUBMITTED"

    # 6. Upload Document & Verify
    doc_res = client.post(f"/claims/{claim_id}/documents", json={
        "doc_type": "FIR Copy"
    })
    assert doc_res.status_code == 201
    doc_id = doc_res.json()["document_id"]
    assert doc_res.json()["verification_status"] == "PENDING"

    # Verify document
    verify_res = client.patch(f"/documents/{doc_id}/verify", json={
        "verification_status": "VERIFIED",
        "verified_by": 1
    })
    assert verify_res.status_code == 200
    assert verify_res.json()["verification_status"] == "VERIFIED"

    # 7. Record Inspection
    insp_res = client.post(f"/claims/{claim_id}/inspections", json={
        "employee_id": 9, # Adjuster
        "findings": "Front bonnet and radiator damaged. Replaced genuine parts warranted.",
        "inspection_date": "2025-03-15"
    })
    assert insp_res.status_code == 201
    insp_id = insp_res.json()["inspection_id"]

    # 8. Create Assessment
    asm_res = client.post(f"/claims/{claim_id}/assessments", json={
        "inspection_id": insp_id,
        "assessed_amount": 58000.00,
        "assessment_date": "2025-03-18"
    })
    assert asm_res.status_code == 201
    asm_id = asm_res.json()["assessment_id"]

    # 9. Adjudicate APPROVED Decision + Settlement Payment in ONE transaction
    dec_res = client.post(f"/assessments/{asm_id}/decision", json={
        "outcome": "APPROVED",
        "amount_paid": 55000.00
    })
    assert dec_res.status_code == 201
    dec_data = dec_res.json()
    assert dec_data["decision"]["outcome"] == "APPROVED"
    assert dec_data["payment"]["amount_paid"] == 55000.00

    # 10. Verify Full Claim Dossier State
    dossier_res = client.get(f"/claims/{claim_id}")
    assert dossier_res.status_code == 200
    dossier = dossier_res.json()
    assert dossier["claim"]["status"] == "SETTLED"
    assert dossier["eligibility"]["status"] == "ELIGIBLE"
    assert len(dossier["documents"]) == 1
    assert len(dossier["inspections"]) == 1
    assert len(dossier["assessments"]) == 1
    assert dossier["decision"] is not None
    assert dossier["payment"] is not None
    assert dossier["rejection"] is None


def test_rejection_workflow(client, conn):
    """
    Executes rejection workflow:
    Claim -> Inspection -> Assessment -> Adjudicate REJECTED -> Rejection Notice in ONE transaction.
    """
    # 1. Use existing incident 2 (Swift on POL-2025-000002)
    claim_res = client.post("/claims", json={
        "incident_id": 2,
        "employee_id": 2,
        "claimed_amount": 35000.00,
        "filed_date": "2024-07-01"
    })
    assert claim_res.status_code == 201
    claim_id = claim_res.json()["claim_id"]

    # 2. Record Inspection
    insp_res = client.post(f"/claims/{claim_id}/inspections", json={
        "employee_id": 10,
        "findings": "Damage inconsistent with reported accident sequence.",
        "inspection_date": "2024-07-05"
    })
    assert insp_res.status_code == 201
    insp_id = insp_res.json()["inspection_id"]

    # 3. Create Assessment
    asm_res = client.post(f"/claims/{claim_id}/assessments", json={
        "inspection_id": insp_id,
        "assessed_amount": 0.00,
        "assessment_date": "2024-07-08"
    })
    assert asm_res.status_code == 201
    asm_id = asm_res.json()["assessment_id"]

    # 4. Adjudicate REJECTED Decision + Rejection record in ONE transaction
    dec_res = client.post(f"/assessments/{asm_id}/decision", json={
        "outcome": "REJECTED",
        "reason": "Pre-existing damage prior to policy inception"
    })
    assert dec_res.status_code == 201
    dec_data = dec_res.json()
    assert dec_data["decision"]["outcome"] == "REJECTED"
    assert dec_data["rejection"]["reason"] == "Pre-existing damage prior to policy inception"
    assert dec_data["payment"] is None

    # 5. Verify claim status is REJECTED
    dossier_res = client.get(f"/claims/{claim_id}")
    assert dossier_res.status_code == 200
    dossier = dossier_res.json()
    assert dossier["claim"]["status"] == "REJECTED"
    assert dossier["rejection"] is not None
    assert dossier["payment"] is None
