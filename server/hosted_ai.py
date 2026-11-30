"""Hosted AI entrypoint. Local development continues to use headcount_api:app."""
from __future__ import annotations
import os
import time
from collections import deque
from uuid import UUID

import httpx
from starlette.middleware.cors import CORSMiddleware
from starlette.responses import JSONResponse
from .headcount_api import app as local_app

LIMITS = {
    "/api/headcount": 10 * 1024 * 1024 + 65536,
    "/api/gemini/lecture-summary": 25 * 1024 * 1024 + 65536,
    "/api/gemini/homework-review": 512 * 1024,
}
HEALTH = {"/api/headcount/health", "/api/gemini/health"}

async def lecturer_id(token: str) -> str | None:
    url = os.getenv("CLASSFLOW_SUPABASE_URL", "").rstrip("/")
    key = os.getenv("CLASSFLOW_SUPABASE_PUBLISHABLE_KEY", "")
    if not url.startswith("https://") or not key:
        raise RuntimeError("Auth configuration unavailable")
    headers = {"apikey": key, "Authorization": "Bearer " + token}
    async with httpx.AsyncClient(timeout=8, follow_redirects=False) as client:
        user = await client.get(url + "/auth/v1/user", headers=headers)
        if user.status_code in (400, 401, 403):
            return None
        user.raise_for_status()
        uid = str(UUID(user.json()["id"]))
        profile = await client.get(url + "/rest/v1/profiles", headers=headers,
                                   params={"select": "role", "id": "eq." + uid})
        profile.raise_for_status()
        rows = profile.json()
        return uid if rows == [{"role": "lecturer"}] else None

class HostedGuard:
    def __init__(self, app):
        self.app = app
        self.active = 0
        self.history = {}

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        path, method = scope["path"], scope["method"]
        async def reject(status, detail):
            await JSONResponse({"detail": detail}, status_code=status,
                               headers={"Cache-Control": "no-store"})(scope, receive, send)
        if not ((path in LIMITS and method == "POST") or (path in HEALTH and method == "GET")):
            return await reject(404, "Not found")
        headers = dict(scope["headers"])
        auth = headers.get(b"authorization", b"").decode("latin1").split()
        if len(auth) != 2 or auth[0].lower() != "bearer" or len(auth[1]) > 8192:
            return await reject(401, "Lecturer sign-in required")
        try:
            uid = await lecturer_id(auth[1])
        except (httpx.HTTPError, RuntimeError, ValueError, KeyError, TypeError):
            return await reject(503, "Authorization service unavailable")
        if uid is None:
            return await reject(403, "Lecturer authorization required")
        if path in HEALTH:
            return await self.app(scope, receive, send)
        limit = LIMITS[path]
        try:
            length = int(headers.get(b"content-length", b"0"))
        except ValueError:
            return await reject(400, "Invalid content length")
        if length < 0 or length > limit:
            return await reject(413, "Request too large")
        now = time.monotonic()
        self.history = {k: v for k, v in self.history.items() if v and now - v[-1] < 60}
        history = self.history.setdefault(uid, deque())
        while history and now - history[0] >= 60:
            history.popleft()
        if len(history) >= 8 or self.active >= 2:
            return await reject(429, "AI service busy; retry shortly")
        history.append(now)
        self.active += 1
        try:
            # Authenticate and bound the actual stream before multipart parsing.
            body = bytearray()
            while True:
                event = await receive()
                if event["type"] == "http.disconnect":
                    return
                chunk = event.get("body", b"")
                if len(body) + len(chunk) > limit:
                    return await reject(413, "Request too large")
                body.extend(chunk)
                if not event.get("more_body", False):
                    break
            payload = bytes(body)
            del body
            first = True
            async def replay():
                nonlocal first
                if first:
                    first = False
                    return {"type": "http.request", "body": payload, "more_body": False}
                return await receive()
            return await self.app(scope, replay, send)
        finally:
            self.active -= 1

origins = [x.strip() for x in os.getenv("CLASSFLOW_ALLOWED_ORIGINS", "").split(",") if x.strip()]
if any(not x.startswith("https://") or "/" in x[8:] or "*" in x for x in origins):
    raise RuntimeError("Configure explicit HTTPS frontend origins")
app = CORSMiddleware(HostedGuard(local_app), allow_origins=origins,
                     allow_methods=["GET", "POST"], allow_headers=["Authorization", "Content-Type"])
