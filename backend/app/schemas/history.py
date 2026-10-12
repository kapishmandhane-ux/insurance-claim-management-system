from typing import Optional
from datetime import datetime
from pydantic import BaseModel

class StatusHistoryResponse(BaseModel):
    history_id: int
    claim_id: int
    old_status: Optional[str] = None
    new_status: str
    changed_at: datetime
    changed_by: Optional[int] = None
    employee_name: Optional[str] = None
    remarks: Optional[str] = None
