from typing import Optional, List, Any, Dict
from datetime import date
from pydantic import BaseModel, Field

class ClaimCreate(BaseModel):
    incident_id: Optional[int] = None
    policy_no: Optional[str] = None
    employee_id: Optional[int] = 1
    claimed_amount: float = Field(..., gt=0)
    filed_date: Optional[date] = None
    incident_type: Optional[str] = "Collision"
    location: Optional[str] = "Chennai"
    incident_date: Optional[date] = None

class ClaimSubmitByPolicy(BaseModel):
    policy_no: str
    incident_type: str = "Collision"
    location: str = "Chennai"
    incident_date: Optional[date] = None
    claimed_amount: float = Field(..., gt=0)
    employee_id: Optional[int] = 1
    filed_date: Optional[date] = None


class DocumentCreate(BaseModel):
    doc_type: str
    verification_status: Optional[str] = "PENDING"
    verified_by: Optional[int] = None

class DocumentVerify(BaseModel):
    verification_status: str = Field(..., pattern="^(VERIFIED|REJECTED)$")
    verified_by: int

class InspectionCreate(BaseModel):
    employee_id: int
    findings: str
    inspection_date: Optional[date] = None

class InvestigationCreate(BaseModel):
    reason: str
    opened_date: Optional[date] = None

class InvestigationClose(BaseModel):
    outcome: str
    closed_date: Optional[date] = None

class AssessmentCreate(BaseModel):
    inspection_id: int
    investigation_id: Optional[int] = None
    estimate_id: Optional[int] = None
    assessed_amount: float = Field(..., ge=0)
    assessment_date: Optional[date] = None

class DecisionCreate(BaseModel):
    outcome: str = Field(..., pattern="^(APPROVED|REJECTED)$")
    decision_date: Optional[date] = None
    # If outcome is APPROVED, amount_paid is used for immediate payment record in same transaction
    amount_paid: Optional[float] = None
    # If outcome is REJECTED, reason is used for immediate rejection record in same transaction
    reason: Optional[str] = None

class ClaimResponse(BaseModel):
    claim_id: int
    incident_id: int
    employee_id: int
    filed_date: date
    claimed_amount: float
    status: str
    employee_name: Optional[str] = None
    incident_type: Optional[str] = None
    policy_no: Optional[str] = None

class ClaimDetailResponse(BaseModel):
    claim: Dict[str, Any]
    incident: Dict[str, Any]
    asset: Dict[str, Any]
    policy: Dict[str, Any]
    customer: Dict[str, Any]
    handling_employee: Dict[str, Any]
    eligibility: Dict[str, Any]
    documents: List[Dict[str, Any]]
    inspections: List[Dict[str, Any]]
    investigations: List[Dict[str, Any]]
    assessments: List[Dict[str, Any]]
    decision: Optional[Dict[str, Any]] = None
    payment: Optional[Dict[str, Any]] = None
    rejection: Optional[Dict[str, Any]] = None
    fraud_scoring: Optional[Dict[str, Any]] = None
    status_history: Optional[List[Dict[str, Any]]] = None
    repair_estimates: Optional[List[Dict[str, Any]]] = None
