# ID document recognition

Reads an identity document (ID card, passport, driving licence) and checks that it is genuine. Returns the masked fields, the document type, and a document-authenticity result.

**Status:** web demo and server proxy included. The demo's sample images are not in this repo; add your own under `web/static/samples/`.

## Endpoints

| Call | Purpose |
|---|---|
| `POST /api/v1/documents/read` (`front`, optional `back`, `reveal_pii`, `include_images`) | Extract fields |
| `POST /api/v1/documents/liveness` (`image`) | Authenticity: `genuine`, `scores` for portrait replacement, printed copy and screen replay |

`reveal_pii` returns unmasked personal fields. It requires a key with PII permission.

## Folders

| Folder | Contents |
|---|---|
| [web/](web/) | Browser demo: document read with authenticity (Verify tab is in [end-to-end-id-verification](../end-to-end-id-verification/)) |
| [server/](server/) | FastAPI proxy |
| [mobile/](mobile/) | On-device ID SDKs |

## Run the demo (Docker)

```bash
docker build -f server/Dockerfile -t id-document-demo .
docker run -p 7860:7860 -e DEMO_API_KEY=<your key> id-document-demo
```
