# Watchlist screening

Screens a visitor against an enrolled watchlist, for example to flag banned persons at a venue. This is the most sensitive use of face search and carries the strongest legal duties.

**Status:** API live. Only use with a lawful basis.

## Endpoints

| Call | Purpose |
|---|---|
| POST /api/v1/collections/{name}/subjects | Enroll watchlist entries with the source reference as `subject_id` |
| POST /api/v1/collections/{name}/search | Screen a visitor's image (`image`, `top_k`, `threshold`) |

## Flow

1. Keep the watchlist in its own collection and record the legal basis for each entry.
2. Screen only at the point of entry, with signage.
3. Treat every match as a lead for a human to check. Never act on the match alone.

## Compliance

Check your jurisdiction before deploying. Many places restrict or ban real-time biometric identification in public spaces (for example, the EU AI Act and some US state laws). Do not deploy this without legal review. Log every screening and every decision.

## Folders

| Folder | Contents |
|---|---|
| [web/](web/) | Browser front end: see the note inside |
| [server/](server/) | Server integration: see the note inside |
| [mobile/](mobile/) | On-device SDKs |
