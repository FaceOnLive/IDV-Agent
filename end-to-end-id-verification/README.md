# End-to-end ID verification

One request runs the whole check: document front (and back), a selfie, and optional document-authenticity check. The result combines the document read, the face match between document photo and selfie, and liveness.

**Status:** API live (`/verify`). Web demo is the Verify tab in [id-document-recognition/web](../id-document-recognition/web/).

## Endpoint

`POST /api/v1/verify`

| Field | Required | Notes |
|---|---|---|
| `document_front` | yes | Image of the front of the document |
| `selfie` | yes | Live selfie |
| `document_back` | no | Needed for documents with data on the back |
| `check_document_liveness` | no | Adds the authenticity check |

### Example

```bash
curl -X POST https://api.faceonlive.si/api/v1/verify \
  -H "Authorization: Bearer $FOL_KEY" \
  -F document_front=@id-front.jpg -F selfie=@selfie.jpg -F check_document_liveness=true
```

## Folders

| Folder | Contents |
|---|---|
| [web/](web/) | Verify tab in the document demo |
| [server/](server/) | Uses the proxy in [id-document-recognition/server](../id-document-recognition/server/) |
| [mobile/](mobile/) | ID and face SDKs for on-device capture |
