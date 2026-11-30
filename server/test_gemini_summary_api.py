"""Offline contract tests for ClassFlow's Gemini lecture-summary endpoint.

Mocks the actual Gemini call; no key, video, API spending, or private material.
"""

from __future__ import annotations

from unittest.mock import patch

from fastapi.testclient import TestClient
from server.headcount_api import app

client = TestClient(app)


def fake_mp4() -> bytes:
    return b"\x00\x00\x00\x18ftypisom" + b"\x00" * 100


def send(data=None, content=None, mime="video/mp4", filename="class.mp4"):
    return client.post(
        "/api/gemini/lecture-summary",
        files={"video": (filename, content if content is not None else fake_mp4(), mime)},
        data={"language": "he", "permission_confirmed": "true", **(data or {})},
    )


def test_health_without_secret(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "demo-secret")
    reply = client.get("/api/gemini/health")
    assert reply.status_code == 200
    assert reply.json()["configured"] is True
    assert "demo-secret" not in reply.text


def test_success_mocked_no_persistent_temp_video(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "fake-key")
    seen_paths = []

    def mock_summary(path, language):
        assert path.is_file()
        assert language == "he"
        seen_paths.append(path)
        return "סיכום מבוסס מקור"

    with patch("server.gemini_summary_api.summarize_video", side_effect=mock_summary):
        reply = send()
    assert reply.status_code == 200, reply.text
    assert reply.json()["summary"] == "סיכום מבוסס מקור"
    assert reply.json()["status"] == "draft_needs_lecturer_review"
    assert len(seen_paths) == 1 and not seen_paths[0].exists()


def test_permission_mandatory(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "fake-key")
    assert send({"permission_confirmed": "false"}).status_code == 400


def test_rejects_oversize(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "fake-key")
    assert send(content=fake_mp4() + b"\x00" * (25 * 1024 * 1024)).status_code == 413


def test_rejects_invalid_mp4(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "fake-key")
    assert send(content=b"not an mp4 video").status_code == 400


def test_rejects_non_mp4_type(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "fake-key")
    assert send(mime="text/plain", filename="data.txt").status_code == 415


def test_rejects_unknown_language(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "fake-key")
    assert send({"language": "xx"}).status_code == 422


def test_missing_key(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    assert send().status_code == 503


def test_provider_failure_sanitized_and_temp_deleted(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "fake-key")
    temp_files = []

    def failure(path, language):
        temp_files.append(path)
        raise RuntimeError("secret and raw provider details")

    with patch("server.gemini_summary_api.summarize_video", side_effect=failure):
        reply = send()
    assert reply.status_code == 502
    assert "secret and raw provider details" not in reply.text
    assert temp_files and not temp_files[0].exists()