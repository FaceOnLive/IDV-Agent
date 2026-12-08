# Transaction step-up

Asks a live face check before a high-risk action such as a large payment, a payout change or a password reset. The check uses the same enrolled face as face login.

**Status:** API live. Front end is up to you.

## Endpoints

| Call | Purpose |
|---|---|
| POST /api/v1/face/liveness | Liveness on the step-up selfie (`image`) |
| POST /api/v1/collections/{name}/subjects/{subject_id}/verify | 1:1 against the account's enrolled face (`image`, `threshold`) |

## Flow

1. Decide in your own risk engine when a step-up is needed.
2. Run liveness, then the 1:1 verify against the account.
3. Allow the action only if both pass. Otherwise hold it for manual review.

## Folders

| Folder | Contents |
|---|---|
| [web/](web/) | Browser front end: see the note inside |
| [server/](server/) | Server integration: see the note inside |
| [mobile/](mobile/) | On-device SDKs |
