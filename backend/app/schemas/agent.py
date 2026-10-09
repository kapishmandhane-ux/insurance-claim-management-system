from typing import Optional
from pydantic import BaseModel

class AgentBase(BaseModel):
    name: str
    license_no: str
    contact: str

class AgentCreate(AgentBase):
    pass

class AgentUpdate(BaseModel):
    name: Optional[str] = None
    contact: Optional[str] = None

class AgentResponse(AgentBase):
    agent_id: int
