from io import BytesIO
from unittest.mock import Mock, patch
import pytest
import requests
from flask import Flask
from werkzeug.datastructures import FileStorage

from backend.services.transcription import transcribe_audio, SpeechError


@pytest.fixture
def app():
    app = Flask(__name__)
    app.config["ASSEMBLYAI_API_KEY"] = "synthetic-key"
    return app


def audio(data=b"synthetic audio"):
    return FileStorage(stream=BytesIO(data), filename="synthetic.wav")


def response(data):
    res = Mock()
    res.json.return_value = data
    return res


def test_modern_model_and_cleanup(app):
    with app.app_context(), patch("backend.services.transcription.requests.Session") as factory, patch("backend.services.transcription.time.sleep"):
        session = factory.return_value.__enter__.return_value
        session.post.side_effect = [response({"upload_url": "https://example.invalid/audio"}),
                                    response({"id": "job-1", "status": "queued"})]
        session.get.return_value = response({"status": "completed", "text": " Hello world "})
        assert transcribe_audio(audio(), "hi") == "Hello world"
        assert session.post.call_args.kwargs["json"]["speech_models"] == ["universal-2"]
        assert session.post.call_args.kwargs["json"]["language_code"] == "hi"
        session.delete.assert_called_once()


def test_provider_rejection_is_not_internal_server_error(app):
    with app.app_context(), patch("backend.services.transcription.requests.Session") as factory:
        session = factory.return_value.__enter__.return_value
        res = requests.Response()
        res.status_code = 401
        session.post.side_effect = requests.HTTPError(response=res)
        with pytest.raises(SpeechError) as exc:
            transcribe_audio(audio(), "en")
        assert exc.value.status == 503
        assert "synthetic-key" not in str(exc.value)


def test_provider_error_cleans_up(app):
    with app.app_context(), patch("backend.services.transcription.requests.Session") as factory:
        session = factory.return_value.__enter__.return_value
        session.post.side_effect = [response({"upload_url": "https://example.invalid/audio"}),
                                    response({"id": "job-2", "status": "error"})]
        with pytest.raises(SpeechError) as exc:
            transcribe_audio(audio(), "auto")
        assert exc.value.status == 422
        assert session.post.call_args.kwargs["json"]["language_detection"] is True
        session.delete.assert_called_once()


def test_missing_key_and_empty_audio(app):
    with app.app_context():
        with pytest.raises(SpeechError) as exc:
            transcribe_audio(audio(b""), "en")
        assert exc.value.status == 400
        app.config["ASSEMBLYAI_API_KEY"] = ""
        with pytest.raises(SpeechError) as exc:
            transcribe_audio(audio(), "en")
        assert exc.value.status == 503
