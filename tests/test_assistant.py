import json
import uuid
from datetime import datetime
from types import SimpleNamespace

import pytest
from flask_security.utils import hash_password

from app import create_app
from backend.ai.assistant import (
    detect_emergency,
    parse_command,
    parse_time,
    respond,
)
from backend.models import MedicineManager, Message, Reminder, Role, User, db, senior_association

NOW = datetime(2026, 12, 1, 10, 0)  # 10:00 AM


# ---------------------------------------------------------------- parsing

@pytest.mark.parametrize(
    "text, expected",
    [
        ("remind me to take my BP tablet at 8 pm", (20, 0)),
        ("remind me at 8:30 am to walk", (8, 30)),
        ("remind me at 20:15", (20, 15)),
        ("remind me to call my son at 7 in the evening", (19, 0)),
        ("remind me to drink water in 30 minutes", (10, 30)),
        ("remind me in 2 hours", (12, 0)),
        ("lunch at noon", (12, 0)),
        ("remind me at 3", (15, 0)),
        ("raat 9 baje dawai", (21, 0)),
        ("रात 9 बजे दवा लेने की याद दिलाओ", (21, 0)),
        ("take 2 tablets", None),
        ("remind me to take my tablet", None),
    ],
)
def test_parse_time(text, expected):
    assert parse_time(text, NOW) == expected


def test_parse_reminder_command():
    cmd = parse_command("Remind me to take my BP tablet at 8 pm every day", NOW)
    assert cmd["name"] == "create_reminder"
    assert cmd["arguments"] == {"title": "Take my BP tablet", "time": "20:00", "frequency": "daily"}


def test_parse_other_commands():
    assert parse_command("What are my medicines?", NOW)["name"] == "list_medicines"
    assert parse_command("meri dawai kya hai", NOW)["name"] == "list_medicines"
    assert parse_command("What's on today?", NOW)["name"] == "list_reminders"
    assert parse_command("Tell me a story", NOW) is None


@pytest.mark.parametrize(
    "text",
    ["I fell down in the bathroom", "I have chest pain", "I can't breathe", "help me please",
     "bachao", "मैं गिर गया", "seene mein dard ho raha hai"],
)
def test_emergency_detected(text):
    assert detect_emergency(text)


@pytest.mark.parametrize(
    "text",
    ["what is a heart attack", "how do I use the emergency button", "what to do if someone has a stroke",
     "I feel fine today", "remind me to call my son"],
)
def test_not_emergency(text):
    assert not detect_emergency(text)


# ---------------------------------------------------------------- actions

@pytest.fixture(scope="module")
def app(tmp_path_factory):
    # A file-backed database gives the background worker and polling request
    # separate connections; in-memory SQLite shares a connection across threads.
    db_path = tmp_path_factory.mktemp("assistant") / "assistant.sqlite"
    app = create_app({"TESTING": True, "SQLALCHEMY_DATABASE_URI": f"sqlite:///{db_path}"})
    with app.app_context():
        for name in ["senior", "caregiver", "family"]:
            if not Role.query.filter_by(name=name).first():
                db.session.add(Role(name=name))
        db.session.commit()
    return app


def make_user(role):
    tag = uuid.uuid4().hex[:10]
    user = User(
        username=f"{role}_{tag}",
        email=f"{role}_{tag}@example.com",
        password=hash_password("x"),
        role_id=Role.query.filter_by(name=role).first().id,
    )
    db.session.add(user)
    db.session.commit()
    return user


def test_reminder_created_without_ai(app):
    with app.app_context():
        senior = make_user("senior")
        reply = respond(senior, "Remind me to take my BP tablet at 8 pm", now=NOW)
        reminder = Reminder.query.filter_by(senior_id=senior.id).one()
        assert reminder.title == "Take my BP tablet"
        assert reminder.time.strftime("%H:%M") == "20:00"
        assert reminder.frequency == "once"
        assert reminder.start_date == NOW.date()
        assert "8:00 PM" in reply
        assert "take your BP tablet" in reply


def test_reminder_without_time_asks(app):
    with app.app_context():
        senior = make_user("senior")
        reply = respond(senior, "remind me to take my tablet", now=NOW)
        assert "What time" in reply
        assert Reminder.query.filter_by(senior_id=senior.id).count() == 0


def test_past_time_moves_to_tomorrow(app):
    with app.app_context():
        senior = make_user("senior")
        reply = respond(senior, "remind me to walk at 9 am", now=NOW)
        reminder = Reminder.query.filter_by(senior_id=senior.id).one()
        assert reminder.start_date > NOW.date()
        assert "tomorrow" in reply


def test_hindi_reply(app):
    with app.app_context():
        senior = make_user("senior")
        reply = respond(senior, "रात 9 बजे दवा लेने की याद दिलाओ", now=NOW)
        assert "9:00 PM" in reply and "याद" in reply
        reminder = Reminder.query.filter_by(senior_id=senior.id).one()
        assert reminder.title == "दवा लेना"
        assert reminder.time.strftime("%H:%M") == "21:00"


def test_lists_medicines(app):
    with app.app_context():
        senior = make_user("senior")
        caregiver = make_user("caregiver")
        db.session.add(MedicineManager(senior_id=senior.id, caregiver_id=caregiver.id,
                                       name="Amlodipine", purpose="blood pressure", no_of_days=30))
        db.session.commit()
        reply = respond(senior, "what are my medicines", now=NOW)
        assert "Amlodipine" in reply and "blood pressure" in reply


def test_emergency_alerts_family(app):
    with app.app_context():
        senior = make_user("senior")
        family = make_user("family")
        db.session.execute(senior_association.insert().values(
            senior_id=senior.id, related_id=family.id, relation_type="family"))
        db.session.commit()
        reply = respond(senior, "I fell down and can't get up", now=NOW)
        msg = Message.query.filter_by(receiver_id=family.id).one()
        assert msg.priority == "High" and "fell down" in msg.content
        assert "112" in reply and "alerted" in reply


def test_emergency_with_nobody_connected(app):
    with app.app_context():
        senior = make_user("senior")
        reply = respond(senior, "help me", now=NOW)
        assert "112" in reply and "couldn't alert" in reply


def test_non_senior_cannot_create_reminder(app):
    with app.app_context():
        family = make_user("family")
        respond(family, "remind me to call mom at 8 pm", now=NOW)
        assert Reminder.query.filter_by(senior_id=family.id).count() == 0


# ---------------------------------------------------------------- AI model

class FakeClient:
    """Mimics the OpenAI client: first asks for a tool, then answers."""

    def __init__(self, tool_name, arguments, final="All set!"):
        self.calls = []
        self.tool_name, self.arguments, self.final = tool_name, arguments, final
        self.chat = SimpleNamespace(completions=SimpleNamespace(create=self.create))

    def create(self, **kwargs):
        self.calls.append(kwargs)
        if len(self.calls) == 1:
            call = SimpleNamespace(id="call_1", function=SimpleNamespace(
                name=self.tool_name, arguments=json.dumps(self.arguments)))
            message = SimpleNamespace(content=None, tool_calls=[call])
        else:
            message = SimpleNamespace(content=self.final, tool_calls=None)
        return SimpleNamespace(choices=[SimpleNamespace(message=message)])


def test_ai_tool_call_creates_reminder(app):
    with app.app_context():
        senior = make_user("senior")
        client = FakeClient("create_reminder", {"title": "Drink water", "time": "11:00", "frequency": "daily"})
        reply = respond(senior, "please remind me to drink water at eleven every day",
                        client=client, model="test-model", now=NOW)
        assert reply == "All set!"
        reminder = Reminder.query.filter_by(senior_id=senior.id).one()
        assert reminder.title == "Drink water" and reminder.frequency == "daily"
        tool_result = json.loads(client.calls[1]["messages"][-1]["content"])
        assert tool_result["ok"] is True
        assert "tools" in client.calls[0]


def test_ai_prompt_includes_medicines(app):
    with app.app_context():
        senior = make_user("senior")
        caregiver = make_user("caregiver")
        db.session.add(MedicineManager(senior_id=senior.id, caregiver_id=caregiver.id,
                                       name="Metformin", no_of_days=10))
        db.session.commit()
        client = FakeClient("list_medicines", {})
        respond(senior, "hello", client=client, model="m", now=NOW)
        assert "Metformin" in client.calls[0]["messages"][0]["content"]


def test_ai_failure_falls_back_to_rules(app):
    with app.app_context():
        senior = make_user("senior")

        def broken(**kwargs):
            raise RuntimeError("service down")

        client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=broken)))
        reply = respond(senior, "remind me to walk at 6 pm", client=client, model="m", now=NOW)
        assert "6:00 PM" in reply
        assert Reminder.query.filter_by(senior_id=senior.id).count() == 1


def test_voice_assistant_route_end_to_end(app):
    import time

    from flask_jwt_extended import create_access_token

    with app.app_context():
        senior = make_user("senior")
        token = create_access_token(identity=str(senior.id))
        senior_id = senior.id
    client = app.test_client()
    headers = {"Authorization": f"Bearer {token}"}
    res = client.post("/api/v1/voice_assistant/", data={"text": "remind me to take my tablet at 9 pm"}, headers=headers)
    assert res.status_code == 200
    chat_id = res.get_json()["chat_id"]

    for _ in range(50):
        res = client.get(f"/api/v1/voice_assistant/response/{chat_id}", headers=headers)
        if res.status_code == 200:
            break
        time.sleep(0.1)
    assert res.status_code == 200
    assert "9:00 PM" in res.get_json()["ai_response"]
    with app.app_context():
        assert Reminder.query.filter_by(senior_id=senior_id).count() == 1
