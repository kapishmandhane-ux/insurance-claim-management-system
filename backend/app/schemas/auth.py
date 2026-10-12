from typing import Optional
from datetime import datetime
from pydantic import BaseModel

class LoginRequest(BaseModel):
    username: str
    password: str

class UserResponse(BaseModel):
    user_id: int
    username: str
    role: str
    customer_id: Optional[int] = None
    agent_id: Optional[int] = None
    employee_id: Optional[int] = None
    created_at: datetime
    token: Optional[str] = None
