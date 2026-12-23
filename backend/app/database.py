"""
File: backend/app/database.py
Purpose: Connects ONLY to PostgreSQL 18 (default port 5433).
No SQLite fallback. Credentials are read from environment variables or backend/.env.
"""

import os
from sqlalchemy import create_engine, text, URL
from sqlalchemy.orm import declarative_base, sessionmaker


def _load_env_file(path: str) -> None:
    if not os.path.isfile(path):
        return
    with open(path, "r", encoding="utf-8") as env_file:
        for raw_line in env_file:
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            key = key.strip()
            value = value.strip().strip('"').strip("'")
            if key:
                os.environ.setdefault(key, value)


# Load environment variables from backend/.env if present
env_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env")
_load_env_file(env_path)

# PostgreSQL 18 connection configuration (no hardcoded credentials)
POSTGRES_USER = os.environ.get("POSTGRES_USER", "postgres")
POSTGRES_PASSWORD = os.environ.get("POSTGRES_PASSWORD", "")
POSTGRES_HOST = os.environ.get("POSTGRES_HOST", "localhost")
POSTGRES_PORT = int(os.environ.get("POSTGRES_PORT", "5433"))
POSTGRES_DB = os.environ.get("POSTGRES_DB", "employee_management")

if not POSTGRES_PASSWORD:
    raise RuntimeError(
        "POSTGRES_PASSWORD is not set. Add your PostgreSQL 18 password to backend/.env "
        f"(host={POSTGRES_HOST}, port={POSTGRES_PORT}, db={POSTGRES_DB})."
    )

DATABASE_URL = URL.create(
    drivername="postgresql+psycopg",
    username=POSTGRES_USER,
    password=POSTGRES_PASSWORD,
    host=POSTGRES_HOST,
    port=POSTGRES_PORT,
    database=POSTGRES_DB,
)

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    connect_args={"connect_timeout": 5},
)

Base = declarative_base()

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)


def get_db():
    """FastAPI dependency that provides a database session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Create database tables and apply required schema migrations."""
    Base.metadata.create_all(bind=engine)

    with engine.connect() as conn:
        conn.execute(text("ALTER TABLE employees ADD COLUMN IF NOT EXISTS role VARCHAR DEFAULT 'Employee';"))
        conn.execute(text("ALTER TABLE employees ADD COLUMN IF NOT EXISTS password VARCHAR;"))
        conn.execute(text("ALTER TABLE employees ADD COLUMN IF NOT EXISTS designation VARCHAR DEFAULT 'Employee';"))
        conn.execute(text("ALTER TABLE employees ADD COLUMN IF NOT EXISTS manager_id INTEGER;"))
        conn.execute(text("ALTER TABLE employees ADD COLUMN IF NOT EXISTS project_name VARCHAR;"))
        conn.execute(text("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS created_by_id INTEGER;"))
        conn.execute(text("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS assigned_by_role VARCHAR DEFAULT 'Self';"))
        conn.execute(text("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS project_name VARCHAR DEFAULT 'General';"))
        conn.execute(text("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS project_id INTEGER;"))
        conn.execute(text("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS assigned_date VARCHAR;"))
        conn.execute(text("ALTER TABLE projects ALTER COLUMN start_date DROP NOT NULL;"))
        conn.execute(text("ALTER TABLE projects ALTER COLUMN due_date DROP NOT NULL;"))
        conn.execute(text("ALTER TABLE projects ALTER COLUMN department DROP NOT NULL;"))
        conn.execute(text("ALTER TABLE projects ALTER COLUMN status DROP NOT NULL;"))
        conn.commit()

    print("PostgreSQL 18 database schema verified successfully.")
