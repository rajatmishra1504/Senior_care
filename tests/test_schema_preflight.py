from sqlalchemy import create_engine, text
from backend.models import db
from backend.schema import missing_schema, require_schema
import pytest


def test_schema_preflight_detects_missing_tables_and_columns():
    engine = create_engine("sqlite:///:memory:")
    try:
        assert "user" in missing_schema(engine)
        db.metadata.create_all(engine)
        assert missing_schema(engine) == []
        with engine.begin() as conn:
            conn.execute(text("DROP TABLE emergency_receipt"))
            conn.execute(text("CREATE TABLE emergency_receipt (id INTEGER PRIMARY KEY)"))
        assert "emergency_receipt.acknowledged_at" in missing_schema(engine)
        with pytest.raises(RuntimeError, match="missing required"):
            require_schema(engine)
    finally:
        engine.dispose()
