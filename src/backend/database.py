"""
Database configuration module.
Sets up the database connection (SQLite locally, or any SQLAlchemy URL such as
a Supabase PostgreSQL database) and the SQLAlchemy session factory.

Set DATABASE_URL (in the environment or in a `.env` file at the project root)
to use a remote database, e.g.:
    DATABASE_URL=postgresql://postgres.xxxx:PASSWORD@aws-0-eu-west-3.pooler.supabase.com:5432/postgres
Without it, the local SQLite file `data/hr_database.db` is used (created automatically).
"""
import os
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent

try:
    from dotenv import load_dotenv
    load_dotenv(PROJECT_ROOT / ".env")
except ImportError:
    pass


def _get_database_url() -> str:
    url = os.getenv("DATABASE_URL", "").strip()
    if not url:
        db_path = PROJECT_ROOT / "data" / "hr_database.db"
        db_path.parent.mkdir(parents=True, exist_ok=True)
        return f"sqlite:///{db_path.as_posix()}"
    # Pin the PostgreSQL driver to psycopg (v3) explicitly: the default driver for
    # "postgresql://" depends on the SQLAlchemy version (psycopg2 in 2.0, psycopg in 2.1).
    # Some providers also hand out "postgres://", which SQLAlchemy does not accept.
    for prefix in ("postgres://", "postgresql://", "postgresql+psycopg2://"):
        if url.startswith(prefix):
            url = "postgresql+psycopg://" + url[len(prefix):]
            break
    return url


SQLALCHEMY_DATABASE_URL = _get_database_url()
IS_SQLITE = SQLALCHEMY_DATABASE_URL.startswith("sqlite")

if IS_SQLITE:
    engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
else:
    # pool_pre_ping avoids errors when the remote server closes idle connections
    engine = create_engine(SQLALCHEMY_DATABASE_URL, pool_pre_ping=True)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()
