"""Offline mocked contract tests; require no AI key, source privacy or quota."""
from __future__ import annotations

from unittest.mock import patch
from fastapi.testclient import TestClient
from server.headcount_api import app

client = TestClient(app)


def post(*, rubric='Return unique strings', a=b'class A {}', b=b'class B {}',
         file_a='A.java', file_b='B.java', confirmed='true'):
    return client.post('/api/gemini/homework-review',
      files={
        'submission_a': (file_a, a, 'text/plain'),
        'submission_b': (file_b, b, 'text/plain'),
      },
      data={'rubric': rubric, 'language': 'he', 'permission_confirmed': confirmed})


def test_success(monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY', 'fake-key')
    with patch('server.gemini_homework_api.evaluate_pair', return_value='שתי ביקורות') as evaluator:
        r = post()
    assert r.status_code == 200, r.text
    assert r.json()['review'] == 'שתי ביקורות'
    assert r.json()['status'] == 'draft_needs_lecturer_review'
    assert evaluator.call_count == 1


def test_no_permission(monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY', 'fake-key')
    assert post(confirmed='false').status_code == 400


def test_empty_rubric(monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY', 'fake-key')
    assert post(rubric=' ').status_code == 400


def test_large_rubric(monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY', 'fake-key')
    assert post(rubric='a' * 4001).status_code == 400


def test_file_too_large(monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY', 'fake-key')
    assert post(a=b'a' * 80001).status_code == 413


def test_empty_source(monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY', 'fake-key')
    assert post(b=b' ').status_code == 400


def test_binary_source(monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY', 'fake-key')
    assert post(b=b'\x00\x01').status_code == 400


def test_wrong_extension(monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY', 'fake-key')
    assert post(file_a='file.exe').status_code == 415


def test_missing_api_key(monkeypatch):
    monkeypatch.delenv('GEMINI_API_KEY', raising=False)
    assert post().status_code == 503


def test_model_failure_no_secret_leak(monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY', 'secret')
    with patch('server.gemini_homework_api.evaluate_pair', side_effect=RuntimeError('secret')):
        r = post()
    assert r.status_code == 502
    assert 'secret' not in r.text