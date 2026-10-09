from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query
from backend.app.db import get_db
from backend.app.schemas.agent import AgentCreate, AgentUpdate, AgentResponse

router = APIRouter(prefix="/agents", tags=["Agents"])

@router.get("", response_model=List[AgentResponse])
def list_agents(
    search: Optional[str] = Query(None, description="Search by name or license number"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0)
):
    with get_db() as conn:
        with conn.cursor() as cur:
            if search:
                term = f"%{search}%"
                cur.execute(
                    """
                    SELECT agent_id, name, license_no, contact
                    FROM agent
                    WHERE name ILIKE %s OR license_no ILIKE %s
                    ORDER BY agent_id ASC
                    LIMIT %s OFFSET %s;
                    """,
                    (term, term, limit, offset)
                )
            else:
                cur.execute(
                    """
                    SELECT agent_id, name, license_no, contact
                    FROM agent
                    ORDER BY agent_id ASC
                    LIMIT %s OFFSET %s;
                    """,
                    (limit, offset)
                )
            return cur.fetchall()

@router.get("/{agent_id}", response_model=AgentResponse)
def get_agent(agent_id: int):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT agent_id, name, license_no, contact FROM agent WHERE agent_id = %s;", (agent_id,))
            row = cur.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail=f"Agent #{agent_id} not found")
            return row

@router.post("", response_model=AgentResponse, status_code=201)
def create_agent(payload: AgentCreate):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO agent (name, license_no, contact)
                VALUES (%s, %s, %s)
                RETURNING agent_id, name, license_no, contact;
                """,
                (payload.name, payload.license_no, payload.contact)
            )
            return cur.fetchone()

@router.put("/{agent_id}", response_model=AgentResponse)
def update_agent(agent_id: int, payload: AgentUpdate):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT agent_id FROM agent WHERE agent_id = %s;", (agent_id,))
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail=f"Agent #{agent_id} not found")

            updates = []
            values = []
            if payload.name is not None:
                updates.append("name = %s")
                values.append(payload.name)
            if payload.contact is not None:
                updates.append("contact = %s")
                values.append(payload.contact)

            if not updates:
                raise HTTPException(status_code=400, detail="No fields provided for update")

            values.append(agent_id)
            query = f"""
                UPDATE agent
                SET {', '.join(updates)}
                WHERE agent_id = %s
                RETURNING agent_id, name, license_no, contact;
            """
            cur.execute(query, tuple(values))
            return cur.fetchone()
