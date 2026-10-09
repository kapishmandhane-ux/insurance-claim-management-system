from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query
from backend.app.db import get_db
from backend.app.schemas.asset import AssetCreate, AssetResponse

router = APIRouter(prefix="/assets", tags=["Assets"])

@router.get("", response_model=List[AssetResponse])
def list_assets(
    policy_no: Optional[str] = Query(None, description="Filter by policy number"),
    asset_type: Optional[str] = Query(None, description="Filter by asset type"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0)
):
    with get_db() as conn:
        with conn.cursor() as cur:
            clauses = []
            params = []
            if policy_no:
                clauses.append("policy_no = %s")
                params.append(policy_no)
            if asset_type:
                clauses.append("asset_type = %s")
                params.append(asset_type)

            where_str = f"WHERE {' AND '.join(clauses)}" if clauses else ""
            params.extend([limit, offset])

            cur.execute(
                f"""
                SELECT asset_id, policy_no, asset_type, description, value
                FROM asset
                {where_str}
                ORDER BY asset_id ASC
                LIMIT %s OFFSET %s;
                """,
                tuple(params)
            )
            return cur.fetchall()

@router.get("/{asset_id}", response_model=AssetResponse)
def get_asset(asset_id: int):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT asset_id, policy_no, asset_type, description, value FROM asset WHERE asset_id = %s;",
                (asset_id,)
            )
            row = cur.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail=f"Asset #{asset_id} not found")
            return row

@router.post("", response_model=AssetResponse, status_code=201)
def create_asset(payload: AssetCreate):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO asset (policy_no, asset_type, description, value)
                VALUES (%s, %s, %s, %s)
                RETURNING asset_id, policy_no, asset_type, description, value;
                """,
                (payload.policy_no, payload.asset_type, payload.description, payload.value)
            )
            return cur.fetchone()
