from fastapi import APIRouter
from backend.app.db import get_db

router = APIRouter(tags=["Health"])

@router.get("/health")
def check_health():
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT 1 AS ok, CURRENT_TIMESTAMP AS server_time, version() AS pg_version;")
            res = cur.fetchone()
            return {
                "status": "healthy",
                "database": "connected",
                "server_time": res["server_time"],
                "postgres_version": res["pg_version"]
            }
