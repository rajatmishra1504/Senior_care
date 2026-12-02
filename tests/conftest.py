import os

# Always override inherited settings BEFORE importing the application.
# Never run destructive test fixtures against an existing database.
os.environ["DATABASE_URL"] = "sqlite:///:memory:"
os.environ["RATELIMIT_ENABLED"] = "1"

import pytest


@pytest.fixture(autouse=True)
def _reset_rate_limits():
    """Each test starts with fresh rate-limit counters."""
    from backend.security import reset_rate_limits

    reset_rate_limits()
    yield
