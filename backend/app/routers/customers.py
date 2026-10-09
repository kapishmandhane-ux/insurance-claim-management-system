from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query
from backend.app.db import get_db
from backend.app.schemas.customer import CustomerCreate, CustomerUpdate, CustomerResponse

router = APIRouter(prefix="/customers", tags=["Customers"])

@router.get("", response_model=List[CustomerResponse])
def list_customers(
    search: Optional[str] = Query(None, description="Search by name or email"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0)
):
    with get_db() as conn:
        with conn.cursor() as cur:
            if search:
                term = f"%{search}%"
                cur.execute(
                    """
                    SELECT customer_id, name, phone, email, address, created_at
                    FROM customer
                    WHERE name ILIKE %s OR email ILIKE %s
                    ORDER BY customer_id ASC
                    LIMIT %s OFFSET %s;
                    """,
                    (term, term, limit, offset)
                )
            else:
                cur.execute(
                    """
                    SELECT customer_id, name, phone, email, address, created_at
                    FROM customer
                    ORDER BY customer_id ASC
                    LIMIT %s OFFSET %s;
                    """,
                    (limit, offset)
                )
            return cur.fetchall()

@router.get("/{customer_id}", response_model=CustomerResponse)
def get_customer(customer_id: int):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT customer_id, name, phone, email, address, created_at
                FROM customer
                WHERE customer_id = %s;
                """,
                (customer_id,)
            )
            row = cur.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail=f"Customer #{customer_id} not found")
            return row

@router.post("", response_model=CustomerResponse, status_code=201)
def create_customer(payload: CustomerCreate):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO customer (name, phone, email, address)
                VALUES (%s, %s, %s, %s)
                RETURNING customer_id, name, phone, email, address, created_at;
                """,
                (payload.name, payload.phone, payload.email, payload.address)
            )
            return cur.fetchone()

@router.put("/{customer_id}", response_model=CustomerResponse)
def update_customer(customer_id: int, payload: CustomerUpdate):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT customer_id FROM customer WHERE customer_id = %s;", (customer_id,))
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail=f"Customer #{customer_id} not found")

            updates = []
            values = []
            if payload.name is not None:
                updates.append("name = %s")
                values.append(payload.name)
            if payload.phone is not None:
                updates.append("phone = %s")
                values.append(payload.phone)
            if payload.email is not None:
                updates.append("email = %s")
                values.append(payload.email)
            if payload.address is not None:
                updates.append("address = %s")
                values.append(payload.address)

            if not updates:
                raise HTTPException(status_code=400, detail="No fields provided for update")

            values.append(customer_id)
            query = f"""
                UPDATE customer
                SET {', '.join(updates)}
                WHERE customer_id = %s
                RETURNING customer_id, name, phone, email, address, created_at;
            """
            cur.execute(query, tuple(values))
            return cur.fetchone()
