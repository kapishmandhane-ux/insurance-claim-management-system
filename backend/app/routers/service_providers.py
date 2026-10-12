"""
Service Provider & Repair Estimate Router.
Handles network garages, medical facilities, and itemized repair estimates for motor claims.
Uses raw SQL operations.
"""

from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query, status
from backend.app.db import get_db
from backend.app.schemas.service_provider import (
    ServiceProviderCreate, ServiceProviderResponse,
    RepairEstimateCreate, RepairEstimateResponse
)

router = APIRouter(tags=["Service Providers & Estimates"])

@router.get("/service-providers", response_model=List[ServiceProviderResponse])
def list_service_providers(
    provider_type: Optional[str] = Query(None, description="Filter by GARAGE, HOSPITAL, etc."),
    city: Optional[str] = Query(None),
    network_only: Optional[bool] = Query(None)
):
    """List registered service providers and network partner facilities."""
    query = "SELECT provider_id, name, provider_type, license_no, city, contact, is_network_partner FROM service_provider WHERE 1=1"
    params = []

    if provider_type:
        query += " AND provider_type = %s"
        params.append(provider_type.upper())
    if city:
        query += " AND city ILIKE %s"
        params.append(f"%{city}%")
    if network_only is not None:
        query += " AND is_network_partner = %s"
        params.append(network_only)

    query += " ORDER BY name ASC"

    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(query, tuple(params))
            return cur.fetchall()

@router.post("/service-providers", response_model=ServiceProviderResponse, status_code=status.HTTP_201_CREATED)
def create_service_provider(payload: ServiceProviderCreate):
    """Enroll a new authorized service provider or network garage."""
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO service_provider (name, provider_type, license_no, city, contact, is_network_partner)
                VALUES (%s, %s, %s, %s, %s, %s)
                RETURNING provider_id, name, provider_type, license_no, city, contact, is_network_partner
                """,
                (payload.name, payload.provider_type.upper(), payload.license_no, payload.city, payload.contact, payload.is_network_partner)
            )
            return cur.fetchone()

@router.get("/service-providers/{provider_id}", response_model=ServiceProviderResponse)
def get_service_provider(provider_id: int):
    """Retrieve details of a specific service provider."""
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT provider_id, name, provider_type, license_no, city, contact, is_network_partner FROM service_provider WHERE provider_id = %s",
                (provider_id,)
            )
            provider = cur.fetchone()
            if not provider:
                raise HTTPException(status_code=404, detail=f"Service provider {provider_id} not found")
            return provider

@router.get("/claims/{claim_id}/estimates", response_model=List[RepairEstimateResponse])
def get_claim_repair_estimates(claim_id: int):
    """List all repair quotes/estimates submitted for a given claim."""
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT re.estimate_id, re.claim_id, re.provider_id, sp.name AS provider_name,
                       re.parts_cost, re.labor_cost, re.total_estimate, re.estimate_date, re.status
                FROM repair_estimate re
                JOIN service_provider sp ON re.provider_id = sp.provider_id
                WHERE re.claim_id = %s
                ORDER BY re.estimate_id DESC
                """,
                (claim_id,)
            )
            return cur.fetchall()

@router.post("/claims/{claim_id}/estimates", response_model=RepairEstimateResponse, status_code=status.HTTP_201_CREATED)
def create_repair_estimate(claim_id: int, payload: RepairEstimateCreate):
    """Submit an itemized garage/provider repair quotation for a motor or property claim."""
    with get_db() as conn:
        with conn.cursor() as cur:
            # Check claim exists
            cur.execute("SELECT claim_id FROM claim WHERE claim_id = %s", (claim_id,))
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail=f"Claim {claim_id} not found")

            cur.execute(
                """
                INSERT INTO repair_estimate (claim_id, provider_id, parts_cost, labor_cost, status)
                VALUES (%s, %s, %s, %s, %s)
                RETURNING estimate_id, claim_id, provider_id, parts_cost, labor_cost, total_estimate, estimate_date, status
                """,
                (claim_id, payload.provider_id, payload.parts_cost, payload.labor_cost, payload.status.upper() if payload.status else 'SUBMITTED')
            )
            new_est = cur.fetchone()

            # Retrieve provider name
            cur.execute("SELECT name FROM service_provider WHERE provider_id = %s", (payload.provider_id,))
            prov = cur.fetchone()
            new_est["provider_name"] = prov["name"] if prov else None
            return new_est
