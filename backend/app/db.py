"""
Database connectivity module for Insurance Claim Management System.
Uses psycopg 3 with RAW SQL ONLY. No ORM used.
"""

import os
from contextlib import contextmanager
from typing import Generator
import psycopg
from psycopg.rows import dict_row
from psycopg import errors
from fastapi import HTTPException
from dotenv import load_dotenv

load_dotenv()

DB_HOST = os.getenv("DB_HOST", "127.0.0.1")
DB_PORT = int(os.getenv("DB_PORT", "5432"))
DB_NAME = os.getenv("DB_NAME", "insurance_db")
DB_USER = os.getenv("DB_USER", "postgres")
DB_PASSWORD = os.getenv("DB_PASSWORD", "postgres")

def get_conn_params(dbname: str = None) -> dict:
    return {
        "host": DB_HOST,
        "port": DB_PORT,
        "dbname": dbname or DB_NAME,
        "user": DB_USER,
        "password": DB_PASSWORD,
    }

def get_connection(dbname: str = None) -> psycopg.Connection:
    return psycopg.connect(**get_conn_params(dbname), row_factory=dict_row)

@contextmanager
def get_db(dbname: str = None) -> Generator[psycopg.Connection, None, None]:
    """
    Context manager providing a psycopg connection with row_factory=dict_row.
    Automatically commits on normal exit, rolls back on exception,
    and translates database errors into clean HTTP 400 exceptions.
    """
    conn = get_connection(dbname)
    try:
        with conn.transaction():
            yield conn
    except errors.RaiseException as e:
        # Catch PL/pgSQL trigger RAISE EXCEPTION messages
        err_msg = str(e).split("\n")[0].strip()
        raise HTTPException(status_code=400, detail=f"Business rule violation: {err_msg}")
    except errors.CheckViolation as e:
        # Catch CHECK constraint violations
        err_msg = str(e).split("\n")[0].strip()
        raise HTTPException(status_code=400, detail=f"Check constraint violation: {err_msg}")
    except errors.ForeignKeyViolation as e:
        # Catch Foreign Key reference failures
        err_msg = str(e).split("\n")[0].strip()
        raise HTTPException(status_code=400, detail=f"Foreign key violation: {err_msg}")
    except errors.UniqueViolation as e:
        # Catch UNIQUE constraint collisions
        err_msg = str(e).split("\n")[0].strip()
        raise HTTPException(status_code=400, detail=f"Unique constraint violation: {err_msg}")
    except errors.NotNullViolation as e:
        err_msg = str(e).split("\n")[0].strip()
        raise HTTPException(status_code=400, detail=f"Required field missing: {err_msg}")
    except errors.DatabaseError as e:
        err_msg = str(e).split("\n")[0].strip()
        raise HTTPException(status_code=400, detail=f"Database error: {err_msg}")
    finally:
        conn.close()
