from typing import Optional
from pydantic import BaseModel, Field

class AssetCreate(BaseModel):
    policy_no: str
    asset_type: str
    description: str
    value: float = Field(..., ge=0)

class AssetUpdate(BaseModel):
    description: Optional[str] = None
    value: Optional[float] = None

class AssetResponse(BaseModel):
    asset_id: int
    policy_no: str
    asset_type: str
    description: str
    value: float
