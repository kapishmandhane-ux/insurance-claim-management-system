"""
Authentication and User Session Router.
Raw SQL operations against app_user table.
"""

from typing import List
from fastapi import APIRouter, HTTPException, Depends, status
from backend.app.db import get_db
from backend.app.schemas.auth import LoginRequest, UserResponse
from backend.app.auth import hash_password, verify_password, create_access_token, get_current_user

router = APIRouter(prefix="/auth", tags=["Authentication & RBAC"])

@router.post("/login", response_model=UserResponse)
def login(creds: LoginRequest):
    """Authenticate user with username and password, returns bearer token."""
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT user_id, username, password_hash, role, customer_id, agent_id, employee_id, created_at
                FROM app_user
                WHERE username = %s
                """,
                (creds.username,)
            )
            user = cur.fetchone()

    if not user or not verify_password(creds.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password"
        )

    token = create_access_token({
        "user_id": user["user_id"],
        "username": user["username"],
        "role": user["role"],
        "customer_id": user["customer_id"],
        "agent_id": user["agent_id"],
        "employee_id": user["employee_id"]
    })

    return {
        "user_id": user["user_id"],
        "username": user["username"],
        "role": user["role"],
        "customer_id": user["customer_id"],
        "agent_id": user["agent_id"],
        "employee_id": user["employee_id"],
        "created_at": user["created_at"],
        "token": token
    }

@router.get("/me", response_model=UserResponse)
def get_profile(current_user: dict = Depends(get_current_user)):
    """Retrieve currently authenticated user profile and active permissions."""
    if not current_user.get("user_id"):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    return current_user

@router.get("/users")
def list_demo_users():
    """List available demo platform accounts for instant role-switching in frontend."""
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT u.user_id, u.username, u.role, u.customer_id, u.agent_id, u.employee_id,
                       COALESCE(c.name, ag.name, emp.name, 'System') AS display_name
                FROM app_user u
                LEFT JOIN customer c ON u.customer_id = c.customer_id
                LEFT JOIN agent ag ON u.agent_id = ag.agent_id
                LEFT JOIN employee emp ON u.employee_id = emp.employee_id
                ORDER BY u.user_id
                """
            )
            return cur.fetchall()
