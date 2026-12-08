# Face liveness detection

Checks that a live person, not a photo, screen or mask, is in front of the camera. Passive liveness: no user action required.

**Status:** web demo and server proxy included. Mobile: see [mobile/](mobile/).

## Endpoint

`POST /api/v1/face/liveness` (multipart `image`, optional `threshold`)

## Folders

| Folder | Contents |
|---|---|
| [web/](web/) | Browser demo (Liveness tab; Age tab is covered in [age-verification](../age-verification/)) |
| [server/](server/) | FastAPI proxy that serves the demo and keeps the API key on the server |
| [mobile/](mobile/) | Links to the on-device SDKs |

## Run the demo (Docker)

From this folder:

```bash
docker build -f server/Dockerfile -t face-liveness-demo .
docker run -p 7860:7860 -e DEMO_API_KEY=<your key> face-liveness-demo
```

Open http://localhost:7860. The key is read from `DEMO_API_KEY` and is never sent to the browser.
