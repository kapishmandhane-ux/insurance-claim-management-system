from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query
from backend.app.db import get_db
from backend.app.schemas.employee import EmployeeCreate, EmployeeUpdate, EmployeeResponse

router = APIRouter(prefix="/employees", tags=["Employees"])

@router.get("", response_model=List[EmployeeResponse])
def list_employees(
    role: Optional[str] = Query(None, description="Filter by role"),
    branch: Optional[str] = Query(None, description="Filter by branch"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0)
):
    with get_db() as conn:
        with conn.cursor() as cur:
            clauses = []
            params = []
            if role:
                clauses.append("role = %s")
                params.append(role)
            if branch:
                clauses.append("branch ILIKE %s")
                params.append(f"%{branch}%")

            where_str = f"WHERE {' AND '.join(clauses)}" if clauses else ""
            params.extend([limit, offset])

            cur.execute(
                f"""
                SELECT employee_id, name, role, branch
                FROM employee
                {where_str}
                ORDER BY employee_id ASC
                LIMIT %s OFFSET %s;
                """,
                tuple(params)
            )
            return cur.fetchall()

@router.get("/{employee_id}", response_model=EmployeeResponse)
def get_employee(employee_id: int):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT employee_id, name, role, branch FROM employee WHERE employee_id = %s;", (employee_id,))
            row = cur.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail=f"Employee #{employee_id} not found")
            return row

@router.post("", response_model=EmployeeResponse, status_code=201)
def create_employee(payload: EmployeeCreate):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO employee (name, role, branch)
                VALUES (%s, %s, %s)
                RETURNING employee_id, name, role, branch;
                """,
                (payload.name, payload.role, payload.branch)
            )
            return cur.fetchone()

@router.put("/{employee_id}", response_model=EmployeeResponse)
def update_employee(employee_id: int, payload: EmployeeUpdate):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT employee_id FROM employee WHERE employee_id = %s;", (employee_id,))
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail=f"Employee #{employee_id} not found")

            updates = []
            values = []
            if payload.name is not None:
                updates.append("name = %s")
                values.append(payload.name)
            if payload.role is not None:
                updates.append("role = %s")
                values.append(payload.role)
            if payload.branch is not None:
                updates.append("branch = %s")
                values.append(payload.branch)

            if not updates:
                raise HTTPException(status_code=400, detail="No fields provided for update")

            values.append(employee_id)
            query = f"""
                UPDATE employee
                SET {', '.join(updates)}
                WHERE employee_id = %s
                RETURNING employee_id, name, role, branch;
            """
            cur.execute(query, tuple(values))
            return cur.fetchone()
