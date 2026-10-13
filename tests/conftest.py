"""
Pytest configuration and fixtures for testing against real PostgreSQL test database.
"""

import os
import sys
from pathlib import Path

# Ensure workspace root is in sys.path for direct pytest invocation
ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

import pytest
from psycopg import connect
from psycopg.rows import dict_row
from fastapi.testclient import TestClient

# Point to test database
os.environ["DB_NAME"] = os.getenv("TEST_DB_NAME", "insurance_test_db")

from backend.app.main import app
from backend.app.db import get_conn_params, get_connection

@pytest.fixture(scope="session")
def db_params():
    return get_conn_params(os.getenv("TEST_DB_NAME", "insurance_test_db"))

@pytest.fixture
def conn(db_params):
    """Provides an isolated database connection for test assertions."""
    c = connect(**db_params, row_factory=dict_row)
    yield c
    c.close()

@pytest.fixture
def client():
    """FastAPI TestClient fixture."""
    with TestClient(app) as test_client:
        yield test_client
