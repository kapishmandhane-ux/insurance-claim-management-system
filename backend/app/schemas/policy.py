from typing import Optional
from datetime import date
from pydantic import BaseModel, Field

class PolicyCreate(BaseModel):
    customer_id: int
    agent_id: int
    type_id: int
    start_date: date
    end_date: date
    sum_insured: float = Field(..., gt=0)
    status: Optional[str] = "ACTIVE"

class PolicyUpdate(BaseModel):
    end_date: Optional[date] = None
    status: Optional[str] = None

class PolicyResponse(BaseModel):
    policy_no: str
    customer_id: int
    agent_id: int
    type_id: int
    start_date: date
    end_date: date
    sum_insured: float
    status: str

class PremiumPaymentCreate(BaseModel):
    amount: float = Field(..., gt=0)
    mode: str
    payment_date: Optional[date] = None

class BeneficiaryCreate(BaseModel):
    name: str
    relationship: str
    share_percent: float = Field(..., gt=0, le=100)
