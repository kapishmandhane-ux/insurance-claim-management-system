import uuid

def test_health_endpoint(client):
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "healthy"
    assert body["database"] == "connected"
    assert "postgres_version" in body

def test_customers_crud(client):
    unique_email = f"cust.{uuid.uuid4().hex[:8]}@example.com"
    # Create customer
    res = client.post("/customers", json={
        "name": "Test Customer",
        "phone": "+91 91234 56789",
        "email": unique_email,
        "address": "100 College Road, Vellore"
    })
    assert res.status_code == 201
    cust_id = res.json()["customer_id"]

    # Duplicate email should fail with 400
    res_dup = client.post("/customers", json={
        "name": "Duplicate Customer",
        "phone": "+91 91234 56789",
        "email": unique_email,
        "address": "100 College Road, Vellore"
    })
    assert res_dup.status_code == 400
    assert "Unique constraint violation" in res_dup.json()["detail"]

    # Get customer
    res_get = client.get(f"/customers/{cust_id}")
    assert res_get.status_code == 200
    assert res_get.json()["name"] == "Test Customer"

def test_agents_list(client):
    res = client.get("/agents?limit=10")
    assert res.status_code == 200
    assert len(res.json()) > 0

def test_employees_filter_by_role(client):
    res = client.get("/employees?role=CLAIMS_OFFICER")
    assert res.status_code == 200
    for e in res.json():
        assert e["role"] == "CLAIMS_OFFICER"

def test_reports_not_found(client):
    res = client.get("/reports/non_existent_report")
    assert res.status_code == 404
    assert "not found" in res.json()["detail"]
