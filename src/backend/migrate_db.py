"""
Migration script to add evaluation_note and comment columns
to the employees table if they do not already exist.
Works with any database supported by SQLAlchemy (SQLite, PostgreSQL/Supabase...).
"""
from sqlalchemy import inspect, text

from .database import engine


def migrate_database():
    """Adds evaluation_note and comment columns to the employees table."""
    inspector = inspect(engine)
    if not inspector.has_table("employees"):
        print("Table 'employees' not found; it will be created on startup.")
        return

    columns = {col["name"] for col in inspector.get_columns("employees")}
    new_columns = {"evaluation_note": "REAL", "comment": "TEXT"}

    try:
        with engine.begin() as conn:
            for name, sql_type in new_columns.items():
                if name not in columns:
                    print(f"Adding column '{name}'...")
                    conn.execute(text(f"ALTER TABLE employees ADD COLUMN {name} {sql_type}"))
                    print(f"✓ Column '{name}' added successfully.")
    except Exception as e:
        print(f"Error during migration: {e}")


if __name__ == "__main__":
    migrate_database()
