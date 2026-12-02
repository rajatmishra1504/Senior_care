"""Bounded AssemblyAI pre-recorded transcription using the v2 HTTP API."""
import time
import requests
from flask import current_app

BASE = "https://api.assemblyai.com/v2"
LANGUAGES = {"en", "hi", "bn", "gu", "kn", "ml", "mr", "pa", "ta", "te"}
MAX_AUDIO_BYTES = 5 * 1024 * 1024


class SpeechError(Exception):
    def __init__(self, message, status):
        super().__init__(message)
        self.status = status


def transcribe_audio(file, lang):
    key = current_app.config.get("ASSEMBLYAI_API_KEY")
    if not key:
        raise SpeechError("Voice transcription is not configured. You can type your message.", 503)
    audio = file.stream.read(MAX_AUDIO_BYTES + 1)
    if not audio:
        raise SpeechError("Please record some audio first.", 400)
    if len(audio) > MAX_AUDIO_BYTES:
        raise SpeechError("Audio must be 5 MB or smaller.", 413)
    job_id = None
    deadline = time.monotonic() + 75
    with requests.Session() as session:
        session.headers.update({"Authorization": key})
        try:
            upload = session.post(BASE + "/upload", data=audio,
                                  headers={"Content-Type": "application/octet-stream"}, timeout=15)
            upload.raise_for_status()
            payload = {"audio_url": upload.json()["upload_url"],
                       "speech_models": ["universal-2"]}
            if lang in LANGUAGES:
                payload["language_code"] = lang
            else:
                payload["language_detection"] = True
            submitted = session.post(BASE + "/transcript", json=payload, timeout=15)
            submitted.raise_for_status()
            job = submitted.json()
            job_id = job["id"]
            while True:
                if job.get("status") == "completed":
                    text = job.get("text")
                    if not isinstance(text, str) or not text.strip():
                        raise SpeechError("No speech was recognized. Try again or type your message.", 422)
                    return text.strip()
                if job.get("status") == "error":
                    current_app.logger.warning("AssemblyAI reported a transcription error")
                    raise SpeechError("The audio could not be transcribed. Try again or type your message.", 422)
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    raise SpeechError("Voice transcription timed out. Try again or type your message.", 504)
                time.sleep(min(2, remaining))
                if time.monotonic() >= deadline:
                    raise SpeechError("Voice transcription timed out. Try again or type your message.", 504)
                result = session.get(BASE + "/transcript/" + job_id, timeout=min(10, remaining))
                result.raise_for_status()
                job = result.json()
        except requests.HTTPError as exc:
            status = exc.response.status_code if exc.response is not None else 0
            current_app.logger.warning("AssemblyAI request failed with HTTP %s", status)
            raise SpeechError("Voice service is unavailable. Please type your message or try later.", 503) from None
        except (requests.RequestException, ValueError, KeyError, TypeError):
            current_app.logger.warning("AssemblyAI connection or response failed")
            raise SpeechError("Voice service is unavailable. Please type your message or try later.", 503) from None
        finally:
            if job_id:
                try:
                    deleted = session.delete(BASE + "/transcript/" + job_id, timeout=5)
                    deleted.raise_for_status()
                except requests.RequestException:
                    current_app.logger.warning("Could not confirm provider transcript deletion")
