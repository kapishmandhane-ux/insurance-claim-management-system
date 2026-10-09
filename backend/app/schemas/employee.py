from typing import Optional
from pydantic import BaseModel

class EmployeeBase(BaseModel):
    name: str
    role: str
    branch: str

class EmployeeCreate(EmployeeBase):
    pass

class EmployeeUpdate(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None
    branch: Optional[str] = None

class EmployeeResponse(EmployeeBase):
    employee_id: int
