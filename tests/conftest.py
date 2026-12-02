import os

# Tests use their own database file so they never touch the app's real data.
# Set before the app (and backend.config) is imported.
os.environ.setdefault("DATABASE_URL", "sqlite:///saathi_test.db")
os.environ.setdefault("RATELIMIT_ENABLED", "1")

import pytest


@pytest.fixture(autouse=True)
def _reset_rate_limits():
    """Each test starts with fresh rate-limit counters."""
    from backend.security import reset_rate_limits

    reset_rate_limits()
    yield
