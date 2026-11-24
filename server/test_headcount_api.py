"""Mocked API tests: require FastAPI/Pillow/httpx, NOT the large model file."""
from __future__ import annotations

import io
import tempfile
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from PIL import Image

from server.headcount_api import app

client = TestClient(app)


def jpeg() -> bytes:
    out = io.BytesIO()
    Image.new("RGB", (80, 50), color="white").save(out, format="JPEG")
    return out.getvalue()


def test_health_is_local_only():
    response = client.get("/api/headcount/health")
    assert response.status_code == 200
    assert response.json()["mode"] == "local-only"


def test_returns_detected_boxes_without_saving_image():
    with tempfile.TemporaryDirectory() as directory:
        checkpoint = Path(directory) / "v8s-head.pt"
        checkpoint.write_bytes(b"fake-checkpoint-for-mocked-test")
        box = {"x1": 10.0, "y1": 3.0, "x2": 22.0, "y2": 17.0, "confidence": 0.9}
        with patch("server.headcount_api.MODEL_PATH", checkpoint), patch(
            "server.headcount_api.predict_heads", return_value=[box]
        ) as detector:
            response = client.post(
                "/api/headcount", files={"image": ("classroom.jpg", jpeg(), "image/jpeg")},
                data={"confidence": "0.25"},
            )
            detector.assert_called_once()
        assert response.status_code == 200, response.text
        body = response.json()
        assert body["estimated_count"] == 1
        assert (body["width"], body["height"]) == (80, 50)
        assert body["boxes"] == [box]
        assert list(Path(directory).iterdir()) == [checkpoint]


def test_reject_invalid_image_type():
    response = client.post("/api/headcount", files={"image": ("x.txt", b"hello", "text/plain")})
    assert response.status_code == 415


def test_reject_broken_image():
    response = client.post("/api/headcount", files={"image": ("x.jpg", b"not-a-jpeg", "image/jpeg")})
    assert response.status_code == 400


def test_reject_oversized_image():
    response = client.post("/api/headcount", files={"image": ("x.jpg", b"x" * (10 * 1024 * 1024 + 1), "image/jpeg")})
    assert response.status_code == 413


def test_reject_invalid_threshold():
    response = client.post("/api/headcount", files={"image": ("x.jpg", jpeg(), "image/jpeg")}, data={"confidence": "1.5"})
    assert response.status_code == 422


def test_missing_checkpoint_returns_actionable_error():
    with tempfile.TemporaryDirectory() as directory:
        with patch("server.headcount_api.MODEL_PATH", Path(directory) / "missing.pt"):
            response = client.post("/api/headcount", files={"image": ("x.jpg", jpeg(), "image/jpeg")})
    assert response.status_code == 503
    assert "v8s-head.pt" in response.json()["detail"]