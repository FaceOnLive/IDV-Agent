# Age verification

Estimates a person's age from one selfie and checks it against a minimum age, for age-gated sign-up and KYC.

**Status:** live through the API. The web demo is the Age tab in [face-liveness](../face-liveness/). Gender is not exposed by the current engine.

## Endpoint

`POST /api/v1/face/age` (multipart `image`, optional `minimum_age` default 18, `threshold`)

Response fields: `decision`, `minimum_age`, `estimated_age`, `confidence`, `probability_at_least_minimum`, `most_likely_range`, `ranges`, `policy.threshold`, `faces_detected`, `warnings`.

### Example

```bash
curl -X POST https://api.faceonlive.si/api/v1/face/age \
  -H "Authorization: Bearer $FOL_KEY" -F image=@selfie.jpg -F minimum_age=21
```

Estimates have error bars. Use the `decision` with a margin, and fall back to document age checks in [id-document-recognition](../id-document-recognition/) for borderline cases.

## Folders

| Folder | Contents |
|---|---|
| [web/](web/) | Uses the Age tab in [face-liveness/web](../face-liveness/web/) |
| [server/](server/) | Uses [face-liveness/server](../face-liveness/server/) |
| [mobile/](mobile/) | On-device age estimation SDK |
