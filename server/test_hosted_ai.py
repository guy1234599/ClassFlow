from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient
from server.hosted_ai import HostedGuard, LIMITS
from server.headcount_api import app as local_app

def client():
    return TestClient(HostedGuard(local_app))

def test_all_ai_routes_require_auth():
    c = client()
    for route in LIMITS:
        assert c.post(route).status_code == 401
    assert c.get("/api/headcount/health").status_code == 401
    assert c.get("/docs").status_code == 404

def test_non_lecturer_and_auth_outage_fail_closed():
    c = client()
    with patch("server.hosted_ai.lecturer_id", new=AsyncMock(return_value=None)):
        for route in LIMITS:
            assert c.post(route, headers={"Authorization": "Bearer fixture"}).status_code == 403
    with patch("server.hosted_ai.lecturer_id", new=AsyncMock(side_effect=RuntimeError())):
        assert c.post("/api/headcount", headers={"Authorization": "Bearer fixture"}).status_code == 503

def test_lecturer_reaches_existing_validation_and_request_limits():
    c = client()
    h = {"Authorization": "Bearer fixture"}
    with patch("server.hosted_ai.lecturer_id", new=AsyncMock(return_value="lecturer")):
        assert c.get("/api/headcount/health", headers=h).status_code == 200
        assert c.post("/api/headcount", headers=h, files={"image": ("bad.txt", b"x", "text/plain")}).status_code == 415
        assert c.post("/api/gemini/lecture-summary", headers=h).status_code == 422
        assert c.post("/api/gemini/homework-review", headers=h).status_code == 422
        assert c.post("/api/headcount", headers={**h, "Content-Length": str(LIMITS["/api/headcount"] + 1)}).status_code == 413

def test_rate_limit():
    c = client()
    with patch("server.hosted_ai.lecturer_id", new=AsyncMock(return_value="lecturer")):
        for _ in range(8):
            assert c.post("/api/headcount", headers={"Authorization": "Bearer fixture"}).status_code == 422
        assert c.post("/api/headcount", headers={"Authorization": "Bearer fixture"}).status_code == 429
