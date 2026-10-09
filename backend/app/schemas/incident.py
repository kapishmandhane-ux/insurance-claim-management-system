from typing import Optional
from datetime import date
from pydantic import BaseModel

class IncidentCreate(BaseModel):
    asset_id: int
    incident_date: date
    incident_type: str
    location: str

class IncidentUpdate(BaseModel):
    incident_type: Optional[str] = None
    location: Optional[str] = None

class IncidentResponse(BaseModel):
    incident_id: int
    asset_id: int
    incident_date: date
    incident_type: str
    location: str
