# Face recognition

Two modes:

- **1:1 verification:** is this the same person as in another photo?
- **1:N search:** who in an enrolled collection is this face? Enroll people into a collection, then search it with a new photo.

**Status:** 1:1 comparison has a web demo. 1:N works through the API; a web UI for collections is not built yet.

## Endpoints

| Mode | Call |
|---|---|
| 1:1 compare | `POST /api/v1/face/compare` (`image1`, `image2`, optional `threshold`) |
| Create collection | `POST /api/v1/collections` `{"name": "..."}` |
| Enroll a person | `POST /api/v1/collections/{name}/subjects` (`image`, `subject_id`, optional `replace`) |
| 1:1 against one enrolled person | `POST /api/v1/collections/{name}/subjects/{subject_id}/verify` (`image`, optional `threshold`) |
| 1:N search | `POST /api/v1/collections/{name}/search` (`image`, optional `top_k` default 5, `threshold`) |
| Remove person / collection | `DELETE /api/v1/collections/{name}/subjects/{subject_id}`, `DELETE /api/v1/collections/{name}` |

### Example: 1:N search

```bash
curl -X POST https://api.faceonlive.si/api/v1/collections/staff/search \
  -H "Authorization: Bearer $FOL_KEY" -F image=@probe.jpg -F top_k=3
```

## Compliance

1:N identification is biometric processing. Get consent and a lawful basis before enrolling anyone (for example GDPR Art. 9 or Illinois BIPA), set a retention period, and delete subjects when they leave the collection.

## Folders

| Folder | Contents |
|---|---|
| [web/](web/) | Browser 1:1 comparison demo |
| [server/](server/) | FastAPI proxy for the demo |
| [mobile/](mobile/) | Links to the on-device SDKs |
