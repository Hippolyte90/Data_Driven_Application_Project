"""
Loads the IBM HR Analytics dataset (Kaggle) into the database.

`seed_if_empty()` is called at API startup: it only imports the dataset when the
`employees` table is empty, so employees added or edited in the app are kept
across restarts.

Run `python -m src.backend.data_setup --force` to wipe and re-import the dataset.
"""
import os
import sys

import kagglehub
import pandas as pd
from sqlalchemy import inspect, text

# Useful columns for the department tables
useful_cols = ['id', 'Age', 'Attrition',
               'Department', 'Education', 'JobRole',
               'MonthlyIncome', 'EnvironmentSatisfaction',
               'JobInvolvement', 'RelationshipSatisfaction',
               'PerformanceRating', 'JobSatisfaction', 'WorkLifeBalance']

organized_cols = [col for col in useful_cols if col != "Department"]

DATASET_TABLES = ["employees", "sales", "RD", "HR"]


def data_department(department_name, data_df):
    """Returns the useful part of the dataset for one department."""
    use_df = data_df[useful_cols]
    data_dep = use_df[use_df["Department"] == department_name]
    data_dep = data_dep.reset_index(drop=True)
    data_dep = data_dep.drop(columns=["Department"])
    return data_dep[organized_cols]


def _get_engine(engine=None):
    if engine is None:
        from .database import engine as default_engine
        engine = default_engine
    return engine


def _employees_count(engine) -> int:
    if not inspect(engine).has_table("employees"):
        return 0
    with engine.connect() as conn:
        return conn.execute(text("SELECT COUNT(*) FROM employees")).scalar() or 0


def setup_db(engine=None):
    """Downloads the dataset and replaces the content of the dataset tables."""
    engine = _get_engine(engine)

    print("Downloading data...")
    path = kagglehub.dataset_download("pavansubhasht/ibm-hr-analytics-attrition-dataset")
    csv_file = "WA_Fn-UseC_-HR-Employee-Attrition.csv"
    df = pd.read_csv(os.path.join(path, csv_file))

    # Default evaluation score, evaluation note and comment columns for HR
    df['score'] = 0.0
    df['evaluation_note'] = None
    df['comment'] = ""

    # EmployeeNumber is used as the ID
    df = df.rename(columns={'EmployeeNumber': 'id'})

    # Create the tables from the SQLAlchemy models (keeps primary keys and types)
    from . import models
    from .database import Base
    Base.metadata.create_all(bind=engine)

    # Empty the dataset tables (users_rh is never touched)
    existing = set(inspect(engine).get_table_names())
    with engine.begin() as conn:
        for table in DATASET_TABLES:
            if table in existing:
                conn.execute(text(f'DELETE FROM "{table}"'))

    # Keep only the columns defined in the models, then append
    emp_cols = [c.name for c in models.Employee.__table__.columns if c.name in df.columns]
    df[emp_cols].to_sql('employees', engine, if_exists='append', index=False, chunksize=500)
    print(f"Employees table filled with {len(df)} employees.")

    for table, department in [("sales", "Sales"),
                              ("RD", "Research & Development"),
                              ("HR", "Human Resources")]:
        dep_df = data_department(department, df)
        dep_df.to_sql(table, engine, if_exists='append', index=False, chunksize=500)
        print(f"{table} table filled with {len(dep_df)} employees.")


def seed_if_empty(engine=None):
    """Imports the dataset only if the employees table is missing or empty."""
    engine = _get_engine(engine)
    if _employees_count(engine) > 0:
        return
    try:
        setup_db(engine)
    except Exception as exc:
        print(f"Could not import the dataset: {exc}")


if __name__ == "__main__":
    if "--force" in sys.argv:
        setup_db()
    else:
        seed_if_empty()
