# Staff check-in and access control

Identifies enrolled staff at a door, kiosk or time clock. The face is matched against the staff collection, and liveness stops a photo being held up to the camera.

**Status:** API live. Front end is up to you.

## Endpoints

| Call | Purpose |
|---|---|
| POST /api/v1/collections/{name}/subjects | Enroll each staff member (`image`, `subject_id`) |
| POST /api/v1/face/liveness | Liveness at the reader (`image`) |
| POST /api/v1/collections/{name}/search | Identify the person (`image`, `top_k=1`, `threshold`) |

## Flow

1. Enroll staff in a dedicated collection.
2. At the reader, run liveness, then search with `top_k=1`.
3. Open the door only for a live match above your threshold.

## Compliance

Staff must be told that face recognition is used, and given a non-biometric badge option if the law requires one.

## Folders

| Folder | Contents |
|---|---|
| [web/](web/) | Browser front end: see the note inside |
| [server/](server/) | Server integration: see the note inside |
| [mobile/](mobile/) | On-device SDKs |
