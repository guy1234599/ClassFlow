"""Local-only YOLO head-counting proof-of-concept for ClassFlow.

Never stores uploads; inference uses the existing v8s-head.pt checkpoint.
Run via: python -m uvicorn server.headcount_api:app --host 127.0.0.1 --port 8000
"""

from __future__ import annotations

import io
import os
import threading
from functools import lru_cache
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from PIL import Image, ImageOps, UnidentifiedImageError

PROJECT_ROOT = Path(__file__).resolve().parents[1]
MODEL_PATH = Path(os.getenv("CLASSFLOW_HEAD_MODEL_PATH", str(PROJECT_ROOT / "experiments" / "v8s-head.pt")))
MAX_UPLOAD_BYTES = 10 * 1024 * 1024
MAX_PIXELS = 20_000_000
ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp"}
INFERENCE_LOCK = threading.Lock()

app = FastAPI(title="ClassFlow — Local Headcount API", version="0.1.0")

# Same localhost-only FastAPI service; Gemini credentials stay server-side.
from .gemini_summary_api import router as gemini_router
app.include_router(gemini_router)
from .gemini_homework_api import router as homework_router
app.include_router(homework_router)


@lru_cache(maxsize=1)
def load_model():
    if not MODEL_PATH.is_file():
        raise FileNotFoundError("Local v8s-head.pt model checkpoint was not found")
    from ultralytics import YOLO  # Lazy import; health endpoint needs no torch.

    return YOLO(str(MODEL_PATH))


def predict_heads(image: Image.Image, confidence: float) -> list[dict[str, float]]:
    """Return only original-image pixel boxes, with no persisted image."""
    model = load_model()
    with INFERENCE_LOCK:  # Ultralytics' shared predictor may not be thread-safe.
        results = model.predict(
            source=image, imgsz=1280, conf=confidence,
            iou=0.7, max_det=300, device="cpu", verbose=False,
        )
    if not results or results[0].boxes is None:
        return []
    boxes = results[0].boxes
    xyxy = boxes.xyxy.cpu().tolist()
    confs = boxes.conf.cpu().tolist()
    return [
        {
            "x1": float(coords[0]), "y1": float(coords[1]),
            "x2": float(coords[2]), "y2": float(coords[3]),
            "confidence": float(score),
        }
        for coords, score in zip(xyxy, confs)
    ]


@app.get("/api/headcount/health")
def health() -> dict[str, object]:
    return {
        "service": "classflow-headcount",
        "model_available": MODEL_PATH.is_file(),
        "mode": "local-only",
    }


@app.post("/api/headcount")
def headcount(
    image: UploadFile = File(...),
    confidence: float = Form(0.25, ge=0.05, le=0.95),
) -> dict[str, object]:
    if image.content_type not in ALLOWED_TYPES:
        raise HTTPException(status_code=415, detail="Upload a JPEG, PNG or WebP image")
    data = image.file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image must not exceed 10 MB")
    try:
        with Image.open(io.BytesIO(data)) as raw:
            if raw.width * raw.height > MAX_PIXELS:
                raise HTTPException(status_code=413, detail="Image exceeds 20 million pixels")
            raw.load()
            prepared = ImageOps.exif_transpose(raw).convert("RGB")
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise HTTPException(status_code=400, detail="Image is unreadable") from exc

    if not MODEL_PATH.is_file():
        raise HTTPException(
            status_code=503,
            detail="Model missing: place v8s-head.pt in experiments/ or set CLASSFLOW_HEAD_MODEL_PATH",
        )
    try:
        boxes = predict_heads(prepared, confidence)
    except (RuntimeError, ImportError, OSError) as exc:
        # A helpful error is preferable to an unhandled exception; do not leak filesystem paths.
        raise HTTPException(status_code=503, detail="YOLO inference unavailable; check Python dependencies and model") from exc

    return {
        "model": "YOLOv8s Head Detection",
        "confidence_threshold": confidence,
        "width": prepared.width,
        "height": prepared.height,
        "estimated_count": len(boxes),
        "boxes": boxes,
        "note": "Anonymous headcount only; does not identify enrolled students.",
    }