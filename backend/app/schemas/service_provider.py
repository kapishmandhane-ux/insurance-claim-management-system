from typing import Optional
from datetime import date
from decimal import Decimal
from pydantic import BaseModel, Field

class ServiceProviderCreate(BaseModel):
    name: str = Field(..., max_length=150)
    provider_type: str = Field(..., description="GARAGE, HOSPITAL, DIAGNOSTIC_CENTER, CONTRACTOR")
    license_no: str = Field(..., max_length=50)
    city: str = Field(..., max_length=100)
    contact: str = Field(..., max_length=50)
    is_network_partner: bool = True

class ServiceProviderResponse(ServiceProviderCreate):
    provider_id: int

class RepairEstimateCreate(BaseModel):
    provider_id: int
    parts_cost: Decimal = Field(..., ge=0)
    labor_cost: Decimal = Field(..., ge=0)
    status: Optional[str] = "SUBMITTED"

class RepairEstimateResponse(BaseModel):
    estimate_id: int
    claim_id: int
    provider_id: int
    provider_name: Optional[str] = None
    parts_cost: Decimal
    labor_cost: Decimal
    total_estimate: Decimal
    estimate_date: date
    status: str
