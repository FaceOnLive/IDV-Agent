"""FaceOnLive demo Space backend.

Serves the static frontend and a same-origin reverse proxy at /api/v1/* that
forwards to the FaceOnLive Identity API, adding the API key server-side. The key
(DEMO_API_KEY) is a Space secret and is never sent to the browser.
"""
import os

import httpx
from fastapi import FastAPI, Request, Response
from fastapi.staticfiles import StaticFiles

UPSTREAM = os.environ.get("FOL_API_BASE", "https://api.faceonlive.si/api/v1").rstrip("/")
API_KEY = os.environ.get("DEMO_API_KEY", "").strip()
TIMEOUT = httpx.Timeout(120.0, connect=15.0)

# Only these upstream paths may be reached through the proxy.
ALLOW = (
    "health",
    "engines",
    "face/liveness",
    "face/compare",
    "face/age",
    "documents/read",
    "documents/liveness",
    "verify",
)

app = FastAPI(title="FaceOnLive demo")


@app.api_route("/api/v1/{path:path}", methods=["GET", "POST"])
async def proxy(path: str, request: Request):
    if path not in ALLOW:
        return Response(content='{"error":{"code":"not_found","message":"Unknown endpoint."}}',
                        status_code=404, media_type="application/json")
    if not API_KEY:
        return Response(content='{"error":{"code":"unconfigured","message":"The demo API key is not set on this Space."}}',
                        status_code=503, media_type="application/json")

    body = await request.body()
    headers = {"Authorization": f"Bearer {API_KEY}"}
    ct = request.headers.get("content-type")
    if ct:
        headers["Content-Type"] = ct

    url = f"{UPSTREAM}/{path}"
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT) as client:
            upstream = await client.request(
                request.method, url, content=body or None,
                params=dict(request.query_params), headers=headers,
            )
    except httpx.TimeoutException:
        return Response(content='{"error":{"code":"engine_unavailable","message":"The engine timed out."}}',
                        status_code=504, media_type="application/json")
    except httpx.HTTPError:
        return Response(content='{"error":{"code":"engine_unavailable","message":"Could not reach the API."}}',
                        status_code=502, media_type="application/json")

    media = upstream.headers.get("content-type", "application/json")
    return Response(content=upstream.content, status_code=upstream.status_code, media_type=media)


# Static frontend (index.html at /). Mount last so /api/v1 wins.
class NoCacheStatic(StaticFiles):
    """Serve the frontend with no-cache so a redeploy is picked up by browsers straight away."""

    async def get_response(self, path, scope):
        resp = await super().get_response(path, scope)
        resp.headers["Cache-Control"] = "no-cache"
        return resp


app.mount("/", NoCacheStatic(directory="static", html=True), name="static")
