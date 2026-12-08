# Document liveness (anti-tamper capture)

Checks a photo of an identity document is genuine. It flags a portrait swapped onto a document, a printed copy, and a screen replay, without reading any personal data.

**Status:** API live. Front end is up to you.

## Endpoints

| Call | Purpose |
|---|---|
| POST /api/v1/documents/liveness | Authenticity check on a document image (`image`, `threshold`) |

## Flow

1. Capture the document on device or in the browser.
2. Send the image to `documents/liveness`.
3. Accept only `decision: genuine`. Send `suspect` results to review, and read `flagged` for the reason.

## Folders

| Folder | Contents |
|---|---|
| [web/](web/) | Browser front end: see the note inside |
| [server/](server/) | Server integration: see the note inside |
| [mobile/](mobile/) | On-device SDKs |
