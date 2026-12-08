// The demo talks to its own Space backend at /api/v1, which forwards each request
// to the FaceOnLive Identity API (api.faceonlive.si) and adds the API key
// server-side. The key is never present in the browser.
window.FOL_SPACE_CONFIG = { apiBase: "/api/v1" }
