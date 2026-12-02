from unittest.mock import Mock, patch
import pytest
from backend import create_app

URL = "/api/v1/voice_assistant/public-chat"


@pytest.fixture
def client():
    return create_app({"TESTING": True}).test_client()


@pytest.mark.parametrize("question,answer", [
    ("2+2", "2 + 2 = 4"),
    ("calculate 12 / 4", "12 / 4 = 3"),
    ("1/0", "Division by zero is undefined."),
])
def test_builtin_calculation(client, question, answer):
    with patch("backend.routes.AI_Voice_Assistant._ai_client", return_value=None):
        data = client.post(URL, json={"message": question}).get_json()
    assert data["response"] == answer and data["mode"] == "built_in"


def test_news_discloses_no_live_access(client):
    data = client.post(URL, json={"message": "todayss india news"}).get_json()
    assert "cannot verify" in data["response"]


def test_no_key_and_no_substring_greeting(client):
    with patch("backend.routes.AI_Voice_Assistant._ai_client", return_value=None):
        for question in ["What is photosynthesis?", "Which country is largest?"]:
            data = client.post(URL, json={"message": question}).get_json()
            assert data["mode"] == "unavailable"
            assert "unavailable" in data["response"]


def test_provider_error_is_explicit(client):
    api = Mock()
    api.with_options.side_effect = RuntimeError("provider unavailable")
    with patch("backend.routes.AI_Voice_Assistant._ai_client", return_value=api):
        data = client.post(URL, json={"message": "Explain gravity"}).get_json()
    assert data["mode"] == "unavailable"


def test_provider_answer(client):
    api = Mock()
    choice = Mock()
    choice.message.content = "Gravity attracts masses."
    api.with_options.return_value.chat.completions.create.return_value.choices = [choice]
    with patch("backend.routes.AI_Voice_Assistant._ai_client", return_value=api):
        data = client.post(URL, json={"message": "Explain gravity"}).get_json()
    assert data["mode"] == "ai" and data["response"] == "Gravity attracts masses."


@pytest.mark.parametrize("payload", [None, [], {"message": 4}, {"message": ""}, {"message": "a"*1001}])
def test_invalid_public_chat_input(client, payload):
    assert client.post(URL, json=payload).status_code == 400


def test_safety_and_faq(client):
    data = client.post(URL, json={"message": "What are the features?"}).get_json()
    assert "not a medical device" in data["response"]
    data = client.post(URL, json={"message": "I have chest pain"}).get_json()
    assert "immediate local emergency help" in data["response"]
