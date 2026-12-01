import uuid
from datetime import datetime, time, timedelta

import pytest
from flask_jwt_extended import create_access_token
from flask_security.utils import hash_password

from app import create_app
from backend.ai.health_risk import (
    assess,
    is_medicine_reminder,
    log_reminder_done,
    record_missed_occurrences,
    run_risk_checks,
    significant_drop,
)
from backend.models import (
    Message,
    Reminder,
    ReminderLog,
    RiskAssessment,
    Role,
    User,
    VoiceAssistantChat,
    db,
    senior_association,
)

NOW = datetime(2026, 12, 1, 21, 0)  # 9 PM


@pytest.fixture(scope="module")
def app():
    app = create_app()
    app.config["TESTING"] = True
    with app.app_context():
        for name in ["senior", "caregiver", "family"]:
            if not Role.query.filter_by(name=name).first():
                db.session.add(Role(name=name))
        db.session.commit()
    return app


def make_user(role):
    tag = uuid.uuid4().hex[:10]
    user = User(username=f"{role}_{tag}", email=f"{role}_{tag}@example.com",
                password=hash_password("x"), role_id=Role.query.filter_by(name=role).first().id)
    db.session.add(user)
    db.session.commit()
    return user


def link(senior, other, relation="family"):
    db.session.execute(senior_association.insert().values(
        senior_id=senior.id, related_id=other.id, relation_type=relation))
    db.session.commit()


SCHEDULE = [("Take BP tablet", time(8, 0), True), ("Morning walk", time(9, 0), False),
            ("Take sugar medicine", time(20, 0), True)]


def add_history(senior, days, status_for, delay_for=lambda day, i: 10):
    """status_for(days_ago, index) -> 'done' | 'missed'."""
    base_id = abs(hash(senior.username)) % 10**6 * 10
    for days_ago in range(days - 1, -1, -1):
        day = NOW.date() - timedelta(days=days_ago)
        for i, (title, at, is_med) in enumerate(SCHEDULE):
            if datetime.combine(day, at) > NOW:
                continue
            status = status_for(days_ago, i)
            completed = (datetime.combine(day, at) + timedelta(minutes=delay_for(days_ago, i))
                         if status == "done" else None)
            db.session.add(ReminderLog(reminder_id=base_id + i, senior_id=senior.id, title=title,
                                       is_medicine=is_med, scheduled_date=day, scheduled_time=at,
                                       status=status, completed_at=completed))
    db.session.commit()


# ------------------------------------------------------------------ unit

def test_medicine_detection():
    assert is_medicine_reminder("Take BP tablet")
    assert is_medicine_reminder("दवा लेना")
    assert is_medicine_reminder("Amlodipine 5mg", ["amlodipine"])
    assert not is_medicine_reminder("Morning walk")


def test_significant_drop():
    assert significant_drop((2, 7), (60, 3))[0]
    assert not significant_drop((8, 1), (60, 3))[0]
    assert not significant_drop((0, 1), (1, 0))[0]  # too little data to be sure


# ------------------------------------------------------------- assessment

def test_stable_senior_is_low_risk(app):
    with app.app_context():
        senior = make_user("senior")
        add_history(senior, 21, lambda d, i: "missed" if (d, i) == (10, 1) else "done")
        result = assess(senior, NOW)
        assert result["level"] == "low", result
        assert result["reasons"] == ["Routine looks normal compared with their usual pattern."]
        assert len(result["daily"]) == 14


def test_declining_senior_is_high_risk(app):
    with app.app_context():
        senior = make_user("senior")
        add_history(senior, 21, lambda d, i: "done" if d >= 3 or (d == 2 and i == 1) else "missed")
        result = assess(senior, NOW)
        assert result["level"] == "high", result
        text = " ".join(result["reasons"])
        assert "fewer reminders than usual" in text
        assert "medicine doses" in text
        assert "in a row" in text
        assert result["metrics"]["missed_medicine_streak"] >= 3


def test_slow_responses_flagged(app):
    with app.app_context():
        senior = make_user("senior")
        add_history(senior, 21, lambda d, i: "done", delay_for=lambda d, i: 120 if d < 3 else 10)
        result = assess(senior, NOW)
        assert any("longer to respond" in r for r in result["reasons"]), result
        assert result["level"] in ("low", "medium")


def test_insufficient_data(app):
    with app.app_context():
        senior = make_user("senior")
        add_history(senior, 1, lambda d, i: "done")
        assert assess(senior, NOW)["level"] == "insufficient_data"


def test_emergency_mention_raises_risk(app):
    with app.app_context():
        senior = make_user("senior")
        db.session.add(VoiceAssistantChat(user_id=senior.id, user_message="I fell down in the kitchen",
                                          ai_response="ok", created_at=NOW - timedelta(days=1)))
        db.session.commit()
        result = assess(senior, NOW)
        assert result["level"] == "medium"
        assert "emergency" in result["reasons"][0]


# --------------------------------------------------------------- history

def test_record_missed_and_late_done(app):
    with app.app_context():
        senior = make_user("senior")
        reminder = Reminder(senior_id=senior.id, title="Take BP tablet", time=time(8, 0),
                            frequency="daily", start_date=NOW.date() - timedelta(days=5), created_by=senior.id)
        future = Reminder(senior_id=senior.id, title="Night tablet", time=time(22, 0),
                          frequency="daily", start_date=NOW.date() - timedelta(days=5), created_by=senior.id)
        db.session.add_all([reminder, future])
        db.session.commit()

        assert record_missed_occurrences(NOW) == 3  # 8 AM today+yesterday, 10 PM yesterday
        assert record_missed_occurrences(NOW) == 0  # idempotent
        logs = ReminderLog.query.filter_by(senior_id=senior.id).all()
        assert all(l.status == "missed" and l.is_medicine for l in logs)

        log_reminder_done(reminder, NOW)  # done late, at 9 PM
        db.session.commit()
        today = ReminderLog.query.filter_by(reminder_id=reminder.id, scheduled_date=NOW.date()).one()
        assert today.status == "done" and today.completed_at == NOW


# ----------------------------------------------------------------- alerts

def test_high_risk_alerts_family_once(app):
    with app.app_context():
        senior = make_user("senior")
        family = make_user("family")
        link(senior, family)
        add_history(senior, 21, lambda d, i: "done" if d >= 3 else "missed")

        run_risk_checks(NOW)
        msgs = Message.query.filter_by(receiver_id=family.id).all()
        assert len(msgs) == 1 and msgs[0].priority == "High"
        assert senior.username in msgs[0].content

        run_risk_checks(NOW + timedelta(hours=2))  # within 24h cooldown
        assert Message.query.filter_by(receiver_id=family.id).count() == 1
        assert RiskAssessment.query.filter_by(senior_id=senior.id).count() == 1  # unchanged, not re-saved

        run_risk_checks(NOW + timedelta(hours=25))  # cooldown over: alerted again
        assert Message.query.filter_by(receiver_id=family.id).count() == 2


# -------------------------------------------------------------------- API

def test_api_permissions(app):
    with app.app_context():
        senior = make_user("senior")
        caregiver = make_user("caregiver")
        stranger = make_user("family")
        link(senior, caregiver, "caregiver")
        add_history(senior, 10, lambda d, i: "done")
        tokens = {u: create_access_token(identity=str(getattr(x, "id")))
                  for u, x in [("senior", senior), ("caregiver", caregiver), ("stranger", stranger)]}
        senior_id = senior.id
    client = app.test_client()

    def get(path, who):
        return client.get(path, headers={"Authorization": f"Bearer {tokens[who]}"})

    assert get(f"/api/v1/health-risk/senior/{senior_id}", "senior").status_code == 200
    assert get(f"/api/v1/health-risk/senior/{senior_id}", "caregiver").status_code == 200
    assert get(f"/api/v1/health-risk/senior/{senior_id}", "stranger").status_code == 404
    mine = get("/api/v1/health-risk/my-seniors", "caregiver").get_json()
    assert [r["senior_id"] for r in mine] == [senior_id]
    assert get("/api/v1/health-risk/my-seniors", "stranger").get_json() == []
