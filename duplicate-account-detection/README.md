# Duplicate account detection

Finds people who sign up more than once, so one person cannot open several accounts for bonuses, trials or fraud.

**Status:** API live. Front end is up to you.

## Endpoints

| Call | Purpose |
|---|---|
| POST /api/v1/collections/{name}/subjects | Index each new account's selfie (`subject_id` = account id) |
| POST /api/v1/collections/{name}/search | Search the new selfie against all indexed faces (`image`, `top_k`, `threshold`) |

## Flow

1. On sign-up, add the selfie to the collection under the account id.
2. Before approving, search the same selfie.
3. If a match with another account id clears your threshold, flag it for review. Do not auto-ban.

## Compliance

Only index faces you need for this check, and delete subjects when accounts are closed.

## Folders

| Folder | Contents |
|---|---|
| [web/](web/) | Browser front end: see the note inside |
| [server/](server/) | Server integration: see the note inside |
| [mobile/](mobile/) | On-device SDKs |
