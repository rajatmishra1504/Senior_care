"""Regression checks: production contact views must never invent care contacts.

These are source-level checks for the Vue components. They do not replace
browser integration tests, but they prevent a dangerous demo-data regression.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCHEDULER = ROOT / "frontend/static/js/pages/caregiver/callscheduler.js"
DASHBOARD = ROOT / "frontend/static/js/pages/senior/seniordashboard.js"


def test_contact_views_do_not_supply_fabricated_contacts():
    for path in (SCHEDULER, DASHBOARD):
        source = path.read_text(encoding="utf-8")
        assert "loadDemoContacts" not in source, path.name
        assert "+1-555-" not in source, path.name
        assert "Sarah Johnson" not in source, path.name
        assert "Nurse Patricia" not in source, path.name


def test_contact_views_have_explicit_failure_handling():
    for path in (SCHEDULER, DASHBOARD):
        source = path.read_text(encoding="utf-8")
        assert "contactsLoadError" in source, path.name
        assert "if (!response.ok)" in source, path.name
        assert "Array.isArray(data.contacts)" in source, path.name
        assert "role=\"alert\"" in source, path.name
