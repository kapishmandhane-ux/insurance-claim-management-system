from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query
from backend.app.db import get_db
from backend.app.schemas.incident import IncidentCreate, IncidentResponse

router = APIRouter(prefix="/incidents", tags=["Incidents"])

@router.get("", response_model=List[IncidentResponse])
def list_incidents(
    asset_id: Optional[int] = Query(None, description="Filter by asset ID"),
    incident_type: Optional[str] = Query(None, description="Filter by incident type"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0)
):
    with get_db() as conn:
        with conn.cursor() as cur:
            clauses = []
            params = []
            if asset_id:
                clauses.append("asset_id = %s")
                params.append(asset_id)
            if incident_type:
                clauses.append("incident_type = %s")
                params.append(incident_type)

            where_str = f"WHERE {' AND '.join(clauses)}" if clauses else ""
            params.extend([limit, offset])

            cur.execute(
                f"""
                SELECT incident_id, asset_id, incident_date, incident_type, location
                FROM incident
                {where_str}
                ORDER BY incident_date DESC, incident_id DESC
                LIMIT %s OFFSET %s;
                """,
                tuple(params)
            )
            return cur.fetchall()

@router.get("/{incident_id}", response_model=IncidentResponse)
def get_incident(incident_id: int):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT incident_id, asset_id, incident_date, incident_type, location FROM incident WHERE incident_id = %s;",
                (incident_id,)
            )
            row = cur.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail=f"Incident #{incident_id} not found")
            return row

@router.post("", response_model=IncidentResponse, status_code=201)
def create_incident(payload: IncidentCreate):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO incident (asset_id, incident_date, incident_type, location)
                VALUES (%s, %s, %s, %s)
                RETURNING incident_id, asset_id, incident_date, incident_type, location;
                """,
                (payload.asset_id, payload.incident_date, payload.incident_type, payload.location)
            )
            return cur.fetchone()
