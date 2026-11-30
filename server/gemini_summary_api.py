"""Local demo-only Gemini lecture summarization.

Security boundary: the FastAPI process must bind to 127.0.0.1, NEVER a public
host. The Gemini API key stays in the *server's* GEMINI_API_KEY environment
variable and is never sent to the Vite/React bundle.

This prototype processes only teacher-approved, synthetic or consented videos.
Do not use identifiable classroom recordings on the free tier without explicit
permission and an appropriate assessment of Google's data-use terms.
"""

from __future__ import annotations

import os
import tempfile
import time
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

router = APIRouter(prefix="/api/gemini", tags=["gemini-demo"])

MAX_VIDEO_BYTES = 25 * 1024 * 1024  # demo guardrail, NOT a Gemini limit
MODEL = os.getenv("CLASSFLOW_GEMINI_MODEL", "gemini-3.1-flash-lite")


def check_mp4(content: bytes) -> bool:
    """Recognize ISO BMFF MP4's ftyp signature (not a full media validation)."""
    return len(content) >= 12 and content[4:8] == b"ftyp"


def build_prompt(language: str) -> str:
    display = "Hebrew" if language == "he" else "English"
    return (
        "You are preparing a rigorous teaching-assistant draft for a university lecturer. "
        f"Write your response in {display}. Use ONLY the video and its audio as evidence; "
        "do not add unsupported concepts. If there is no speech or the audio cannot "
        "be understood, say so explicitly, and do not invent spoken content. "
        "Present (1) a one-paragraph summary, (2) a structured list of key concepts "
        "and explanations, (3) significant examples or questions discussed, "
        "(4) timestamps for claims IF verifiable from the video, otherwise mark "
        "timing unknown, and (5) limitations or unclear portions. "
        "This is a DRAFT requiring lecturer review, not a verified transcript. "
        "Do not claim verbatim quotations unless you can actually verify them."
    )


def summarize_video(path: Path, language: str) -> str:
    """Upload, wait for file processing, request a summary, then delete remote file.

    Runs in the FastAPI sync endpoint threadpool. Import lazily, so existing YOLO
    routes and mocked tests don't require google-genai to be installed.
    """
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not set")
    from google import genai

    client = genai.Client(api_key=api_key)
    uploaded = None
    try:
        uploaded = client.files.upload(file=str(path))
        if not uploaded.name:
            raise RuntimeError("File upload returned no resource name")
        deadline = time.monotonic() + 180
        while True:
            state_obj = getattr(uploaded, "state", None)
            state_name = getattr(state_obj, "name", str(state_obj)).upper()
            if state_name == "ACTIVE":
                break
            if state_name == "FAILED":
                raise RuntimeError("Gemini could not process the video")
            if time.monotonic() >= deadline:
                raise RuntimeError("Timed out waiting for video processing")
            time.sleep(3)
            uploaded = client.files.get(name=uploaded.name)
        result = client.models.generate_content(
            model=MODEL,
            contents=[uploaded, build_prompt(language)],
        )
        summary = (getattr(result, "text", None) or "").strip()
        if not summary:
            raise RuntimeError("Gemini returned an empty summary")
        return summary
    finally:
        try:
            if uploaded is not None and getattr(uploaded, "name", None):
                client.files.delete(name=uploaded.name)
        except Exception:
            # File API may delete automatically later. Never expose remote file IDs.
            pass
        client.close()


@router.get("/health")
def gemini_health() -> dict[str, object]:
    return {
        "service": "classflow-gemini-summary",
        "configured": bool(os.getenv("GEMINI_API_KEY", "").strip()),
        "model": MODEL,
        "mode": "local-only",
    }


@router.post("/lecture-summary")
def lecture_summary(
    video: UploadFile = File(...),
    language: Literal["he", "en"] = Form("he"),
    permission_confirmed: bool = Form(False),
) -> dict[str, object]:
    """Return an ephemeral draft; neither video nor output is persisted by ClassFlow."""
    if not permission_confirmed:
        raise HTTPException(status_code=400, detail="Confirm you may send this video to Gemini")
    if video.content_type not in ("video/mp4", "application/octet-stream"):
        raise HTTPException(status_code=415, detail="Upload an MP4 video")
    if not video.filename or not video.filename.lower().endswith(".mp4"):
        raise HTTPException(status_code=415, detail="File must end in .mp4")
    content = video.file.read(MAX_VIDEO_BYTES + 1)
    if len(content) > MAX_VIDEO_BYTES:
        raise HTTPException(status_code=413, detail="Demo supports MP4 files up to 25 MB")
    if not check_mp4(content):
        raise HTTPException(status_code=400, detail="Invalid or unreadable MP4 header")
    if not os.getenv("GEMINI_API_KEY", "").strip():
        raise HTTPException(status_code=503, detail="Set GEMINI_API_KEY in the server terminal")

    temporary_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=".mp4", delete=False) as tmp:
            temporary_path = Path(tmp.name)
            tmp.write(content)
        try:
            draft = summarize_video(temporary_path, language)
        except Exception as exc:
            # No key, raw API response, or sensitive file details reach the browser.
            raise HTTPException(
                status_code=502,
                detail="Gemini summarization failed. Check the server terminal, model and AI Studio quota.",
            ) from exc
        return {
            "summary": draft,
            "model": MODEL,
            "language": language,
            "status": "draft_needs_lecturer_review",
            "note": "AI-generated: verify claims/timestamps against the recording before sharing.",
        }
    finally:
        if temporary_path is not None:
            temporary_path.unlink(missing_ok=True)