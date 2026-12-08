# Age-gated sign-up

Stops under-age users from signing up. Estimates age from a selfie and, where the user is borderline or the service needs proof, reads date of birth from an ID document.

**Status:** API live. Front end is up to you.

## Endpoints

| Call | Purpose |
|---|---|
| POST /api/v1/face/age | Estimate age from a selfie (`image`, `minimum_age`) |
| POST /api/v1/documents/read | Read date of birth from the ID (`front`, `back`) |
| POST /api/v1/documents/liveness | Check the ID is genuine (`image`) |

## Flow

1. Run an age estimate on the selfie with your `minimum_age`.
2. If the result is clearly above or below, decide.
3. If it is borderline, ask for an ID, read the date of birth, and check it is genuine before deciding.

## Compliance

Store only the age decision, not the image or the date of birth, unless you need it for records.

## Folders

| Folder | Contents |
|---|---|
| [web/](web/) | Browser front end: see the note inside |
| [server/](server/) | Server integration: see the note inside |
| [mobile/](mobile/) | On-device SDKs |
