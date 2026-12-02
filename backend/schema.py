"""Non-destructive schema compatibility checks for Saathi.

Run against a restored staging backup first. create_all can add tables but
cannot upgrade existing columns; do not use it as a migration engine.
"""
from sqlalchemy import create_engine, inspect
from backend.models import db


def missing_schema(engine):
    inspector = inspect(engine)
    existing = set(inspector.get_table_names())
    missing = []
    for table in db.metadata.sorted_tables:
        if table.name not in existing:
            missing.append(table.name)
            continue
        columns = {column["name"] for column in inspector.get_columns(table.name)}
        missing.extend(table.name + "." + column.name for column in table.columns if column.name not in columns)
    return missing


def require_schema(engine):
    missing = missing_schema(engine)
    if missing:
        raise RuntimeError("Database schema is missing required tables/columns: " + ", ".join(missing))


def main():
    import argparse
    import os

    parser = argparse.ArgumentParser(description="Check database compatibility without changing existing records.")
    parser.add_argument("--create-missing-tables", action="store_true",
                        help="Explicitly create absent tables only, after backup and staging review.")
    args = parser.parse_args()
    uri = os.environ.get("DATABASE_URL")
    if not uri:
        parser.error("Set DATABASE_URL explicitly using your secure environment.")
    engine = create_engine(uri)
    try:
        if args.create_missing_tables:
            db.metadata.create_all(engine)
        require_schema(engine)
        print("Required tables and columns exist. This does not verify data, constraints or backup recovery.")
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()
