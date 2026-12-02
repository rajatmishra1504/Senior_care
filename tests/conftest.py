import pytest


@pytest.fixture(autouse=True)
def _reset_rate_limits():
    """Each test starts with fresh rate-limit counters."""
    from backend.security import reset_rate_limits

    reset_rate_limits()
    yield
