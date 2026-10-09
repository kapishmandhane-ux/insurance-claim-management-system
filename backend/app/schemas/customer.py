from typing import Optional
from datetime import datetime
from pydantic import BaseModel, EmailStr

class CustomerBase(BaseModel):
    name: str
    phone: str
    email: EmailStr
    address: str

class CustomerCreate(CustomerBase):
    pass

class CustomerUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    address: Optional[str] = None

class CustomerResponse(CustomerBase):
    customer_id: int
    created_at: datetime
