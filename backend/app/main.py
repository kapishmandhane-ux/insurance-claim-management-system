"""
Insurance Claim Management System - Main FastAPI Application
Raw SQL, PostgreSQL 16, psycopg 3, Pydantic validation, Vanilla HTML/JS frontend.
"""

import os
from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles

from backend.app.routers import (
    health, customers, agents, employees,
    policies, assets, incidents, claims, reports,
    auth, service_providers, history
)

app = FastAPI(
    title="Insurance Claim Management System",
    description="Relational database tracking insurance claims from submission to settlement. Enforces 3NF and business rules in PostgreSQL 16 using RAW SQL.",
    version="2.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# Enable CORS for external access
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API Routers
app.include_router(health.router)
app.include_router(auth.router)
app.include_router(customers.router)
app.include_router(agents.router)
app.include_router(employees.router)
app.include_router(policies.router)
app.include_router(assets.router)
app.include_router(incidents.router)
app.include_router(claims.router)
app.include_router(service_providers.router)
app.include_router(history.router)
app.include_router(reports.router)

# Mount Frontend static files
frontend_dir = Path(__file__).resolve().parent.parent.parent / "frontend"
dist_dir = Path(__file__).resolve().parent.parent.parent / "frontend-react" / "dist"

# 1. Mount React build assets if available
if dist_dir.exists() and (dist_dir / "static-app").exists():
    app.mount("/static-app", StaticFiles(directory=str(dist_dir / "static-app")), name="react_static_app")

    @app.get("/", include_in_schema=False)
    def serve_react_root():
        return FileResponse(dist_dir / "index.html")

    if (dist_dir / "favicon.svg").exists():
        @app.get("/favicon.svg", include_in_schema=False)
        def serve_favicon():
            return FileResponse(dist_dir / "favicon.svg")

elif frontend_dir.exists():
    @app.get("/", include_in_schema=False)
    def serve_index():
        return FileResponse(frontend_dir / "index.html")

# 2. Preserve Phase 1 minimal HTML pages
if frontend_dir.exists():
    app.mount("/static", StaticFiles(directory=str(frontend_dir)), name="static")

    @app.get("/legacy", include_in_schema=False)
    def serve_legacy_index():
        return FileResponse(frontend_dir / "index.html")

    @app.get("/claims.html", include_in_schema=False)
    def serve_claims_page():
        return FileResponse(frontend_dir / "claims.html")

    @app.get("/claim.html", include_in_schema=False)
    def serve_claim_detail_page():
        return FileResponse(frontend_dir / "claim.html")

    @app.get("/reports.html", include_in_schema=False)
    def serve_reports_page():
        return FileResponse(frontend_dir / "reports.html")
