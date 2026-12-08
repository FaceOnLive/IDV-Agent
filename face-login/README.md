# Face login

Signs a returning user in with their face. The user's enrolled face is compared 1:1 with a live selfie, after a liveness check so a photo cannot be used.

**Status:** API live. Front end is up to you.

## Endpoints

| Call | Purpose |
|---|---|
| POST /api/v1/collections/{name}/subjects | Enroll the user's face at sign-up (`image`, `subject_id`) |
| POST /api/v1/face/liveness | Confirm a live person is present (`image`) |
| POST /api/v1/collections/{name}/subjects/{subject_id}/verify | 1:1 match of the selfie against that user's enrolled face (`image`, `threshold`) |

## Flow

1. At sign-up, enroll the user with a consented selfie.
2. At login, run liveness on the selfie.
3. If liveness passes, run the 1:1 verify against that user's `subject_id`.
4. Sign the user in only if both pass. Fall back to a second factor on failure.

## Compliance

Face data is biometric. Get explicit consent at enrollment and offer a non-biometric alternative.

## Folders

| Folder | Contents |
|---|---|
| [web/](web/) | Browser front end: see the note inside |
| [server/](server/) | Server integration: see the note inside |
| [mobile/](mobile/) | On-device SDKs |
