"""
Authentication and Role-Based Access Control (RBAC) Module.
Uses raw SQL queries against PostgreSQL app_user table with HMAC-SHA256 tokens.
"""

import os
import hmac
import hashlib
import json
import base64
import time
from typing import Optional, List
from fastapi import HTTPException, Header, Depends, status
from backend.app.db import get_db

SECRET_KEY = os.getenv("AUTH_SECRET_KEY", "insurance-jwt-secret-key-vit-2025-secure")

def hash_password(password: str) -> str:
    """Generate SHA-256 hex digest for password."""
    return hashlib.sha256(password.encode("utf-8")).hexdigest()

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify plain password matches hash."""
    return hash_password(plain_password) == hashed_password

def create_access_token(data: dict, expires_in_seconds: int = 86400) -> str:
    """Create lightweight signed HMAC-SHA256 bearer token."""
    payload = data.copy()
    payload["exp"] = int(time.time()) + expires_in_seconds
    raw_json = json.dumps(payload, separators=(',', ':')).encode('utf-8')
    b64_payload = base64.urlsafe_b64encode(raw_json).decode('utf-8').rstrip('=')
    signature = hmac.new(SECRET_KEY.encode('utf-8'), b64_payload.encode('utf-8'), hashlib.sha256).hexdigest()
    return f"{b64_payload}.{signature}"

def decode_access_token(token: str) -> Optional[dict]:
    """Decode and verify token signature and expiration."""
    try:
        parts = token.split(".")
        if len(parts) != 2:
            return None
        b64_payload, signature = parts
        expected_sig = hmac.new(SECRET_KEY.encode('utf-8'), b64_payload.encode('utf-8'), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(signature, expected_sig):
            return None
        
        # Add padding back if necessary
        padding = len(b64_payload) % 4
        if padding > 0:
            b64_payload += '=' * (4 - padding)
        
        raw_json = base64.urlsafe_b64decode(b64_payload.encode('utf-8')).decode('utf-8')
        payload = json.loads(raw_json)
        
        if payload.get("exp") and time.time() > payload["exp"]:
            return None
            
        return payload
    except Exception:
        return None

def get_current_user(
    authorization: Optional[str] = Header(None),
    x_user_role: Optional[str] = Header(None)
) -> dict:
    """
    Extracts authenticated user from Bearer token.
    Falls back to X-User-Role header for rapid development and API testing.
    """
    # 1. Bearer Token Authentication
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ")[1]
        payload = decode_access_token(token)
        if payload and "user_id" in payload:
            with get_db() as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        "SELECT user_id, username, role, customer_id, agent_id, employee_id, created_at FROM app_user WHERE user_id = %s",
                        (payload["user_id"],)
                    )
                    user = cur.fetchone()
                    if user:
                        return user

    # 2. Development Role Header Fallback (e.g. X-User-Role: MANAGER)
    if x_user_role:
        role_upper = x_user_role.upper()
        with get_db() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT user_id, username, role, customer_id, agent_id, employee_id, created_at FROM app_user WHERE role = %s LIMIT 1",
                    (role_upper,)
                )
                user = cur.fetchone()
                if user:
                    return user

    # 3. Default to public anonymous / unauthenticated guest
    return {
        "user_id": None,
        "username": "guest",
        "role": "ANONYMOUS",
        "customer_id": None,
        "agent_id": None,
        "employee_id": None
    }

def require_role(allowed_roles: List[str]):
    """FastAPI Dependency enforcing RBAC role checks."""
    def role_checker(current_user: dict = Depends(get_current_user)):
        user_role = current_user.get("role")
        if user_role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied: Role '{user_role}' is not authorized. Required: {allowed_roles}"
            )
        return current_user
    return role_checker
