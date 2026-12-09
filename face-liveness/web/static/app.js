/* FaceOnLive demo Space — shared app.
   A thin frontend for the FaceOnLive Identity API (api.faceonlive.si). Images are
   posted to a same-origin proxy that adds the API key server-side, so no key is ever
   exposed in the browser. Config per Space lives in the #fol-space JSON block. */
(function () {
  "use strict"

  /* ======================================================================== */
  /*                                  Config                                  */
  /* ======================================================================== */

  const SPACE = JSON.parse(document.getElementById("fol-space").textContent)
  const DEFAULT_API = "/api/v1"
  const API = resolveApi()
  const REQUEST_TIMEOUT_MS = 90000
  const SAMPLE_TYPE = "application/x-faceonlive-sample"
  const GH = "https://github.com/FaceOnLive"
  const LINKS = {
    site: "https://faceonlive.com",
    docs: "https://solutions.faceonlive.si/docs",
    portal: "https://solutions.faceonlive.si",
    contact: "https://faceonlive.com",
    github: GH,
  }

  function resolveApi() {
    const configured = (window.FOL_SPACE_CONFIG && window.FOL_SPACE_CONFIG.apiBase) || DEFAULT_API
    // `?api=` is honoured only on a local preview, so a link can't redirect uploads elsewhere.
    const local = location.hostname === "localhost" || location.hostname === "127.0.0.1"
    const override = local ? new URLSearchParams(location.search).get("api") : null
    return String(override || configured).replace(/\/+$/, "")
  }

  const TOOLS = {
    liveness: {
      id: "liveness",
      group: "face",
      label: "Face Liveness",
      short: "Passive presentation-attack detection",
      action: "Run Liveness",
      icon: "scanEye",
      endpoint: "/face/liveness",
      description:
        "Checks whether a selfie is a live person in front of the camera — not a printed photo, a screen replay, or a mask. One image, one call.",
      slots: ["Selfie"],
      fields: ["image"],
      optional: [],
      samples: "face",
      href: "https://faceonlive.com",
      product: "Face Liveness Detection SDK",
      github: GH + "/Face-Liveness-Detection-SDK-Linux",
    },
    age: {
      id: "age",
      group: "face",
      label: "Age Estimation",
      short: "Face-based age check for age-gating",
      action: "Estimate age",
      icon: "scanFace",
      endpoint: "/face/age",
      description:
        "Estimates a person's age from a single selfie and screens them against a minimum age — for age-restricted sign-up and KYC. (Gender is not exposed by the current engine.)",
      slots: ["Face"],
      fields: ["image"],
      optional: [],
      samples: "faceage",
      href: "https://faceonlive.com",
      product: "Face Attribute SDK",
      github: GH + "/Face-Attribute-Recognition-SDK-Linux",
    },
    compare: {
      id: "compare",
      group: "face",
      label: "Face Matching",
      short: "1:1 face verification",
      action: "Compare faces",
      icon: "users",
      endpoint: "/face/compare",
      description:
        "Compares two photos and returns a similarity score and a same / different decision — the 1:1 check behind selfie-to-ID and face login.",
      slots: ["Reference", "Candidate"],
      fields: ["image1", "image2"],
      optional: [],
      samples: "face",
      href: "https://faceonlive.com",
      product: "Face Recognition SDK",
      github: GH + "/Face-Recognition-SDK-Linux",
    },
    "doc-read": {
      id: "doc-read",
      group: "document",
      label: "ID Document Recognition",
      short: "Read passports, ID cards & licenses",
      action: "Read document",
      icon: "idCard",
      endpoint: "/documents/read",
      description:
        "Reads a passport, national ID card, or driver license — the printed fields, dates, MRZ, portrait, and a document-authenticity check. Add the back for cards that carry data there.",
      slots: ["Front", "Back"],
      fields: ["front", "back"],
      optional: [1],
      samples: "document",
      href: "https://faceonlive.com",
      product: "ID Document Recognition SDK",
      github: GH + "/ID-Card-Passport-Recognition-SDK-Linux",
      flags: { reveal_pii: "true", include_images: "true" },
    },
    verify: {
      id: "verify",
      group: "document",
      label: "ID Verification",
      short: "Document + selfie, one call",
      action: "Verify identity",
      icon: "fileCheck",
      endpoint: "/verify",
      description:
        "One call: reads the ID document, checks the selfie is live, and matches the selfie to the document portrait. Returns pass / review / fail with every check.",
      slots: ["Document front", "Selfie", "Document back"],
      fields: ["document_front", "selfie", "document_back"],
      optional: [2],
      samples: "verify",
      href: "https://faceonlive.com",
      product: "ID Verification · OpenKYC",
      github: GH + "/IDV-Agent",
      flags: { check_document_liveness: "true", reveal_pii: "true" },
    },
  }

  /* ======================================================================== */
  /*                         Document request options                         */
  /* ======================================================================== */

  const DOC_LANGUAGES = Array.isArray(window.FP_DOC_LANGUAGES) ? window.FP_DOC_LANGUAGES : []
  const DOC_RESPONSE_MODULES = [
    { key: "OCR", label: "OCR", hint: "Printed visual-zone fields" },
    { key: "MRZ", label: "MRZ", hint: "Machine-readable zone" },
    { key: "Barcode", label: "Barcode / QR", hint: "PDF417, QR and others" },
    { key: "ImageQuality", label: "Image quality", hint: "Focus, glare, framing" },
    { key: "Authenticity", label: "Authenticity", hint: "Liveness / anti-spoof" },
  ]
  const DOC_QA_CHECKS = [
    { key: "sharp", label: "Sharpness", hint: "Blur / focus" },
    { key: "glare", label: "Glare", hint: "Reflections" },
    { key: "cover", label: "Occlusion", hint: "Fingers / objects" },
  ]
  const DEFAULT_DOC_OPTIONS = {
    response: { OCR: true, MRZ: true, Barcode: true, ImageQuality: true, Authenticity: true },
    lang: [],
    checks: { sharp: true, glare: true, cover: true },
    checksStrict: false,
    verifyStrict: false,
    cropped: false,
    mergeNames: true,
    minDpi: 150,
    maxTilt: 10,
    margin: 0,
  }

  function cloneDocOptions(options) {
    return {
      ...options,
      response: { ...options.response },
      checks: { ...options.checks },
      lang: options.lang.slice(),
    }
  }

  function isDefaultDocOptions(options) {
    return JSON.stringify(options) === JSON.stringify(DEFAULT_DOC_OPTIONS)
  }

  function buildDocOptions(toolId, options) {
    const payload = {}
    if (toolId === "doc-process") {
      payload.response = {}
      DOC_RESPONSE_MODULES.forEach((module) => {
        payload.response[module.key] = options.response[module.key] ? "normal" : "none"
      })
    }
    if (options.lang.length) payload.lang = options.lang.slice()
    payload.checks = DOC_QA_CHECKS.map((check) => check.key).filter((key) => options.checks[key])
    payload.checksStrict = options.checksStrict
    payload.verifyStrict = options.verifyStrict
    payload.photo = { cropped: options.cropped }
    payload.fine = {
      mergeNames: options.mergeNames,
      qa: { minDpi: options.minDpi, maxTilt: options.maxTilt, margin: options.margin },
    }
    return payload
  }

  /* ======================================================================== */
  /*                                   Icons                                  */
  /* ======================================================================== */

  const SHIELD =
    '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>'
  const CORNERS =
    '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/>'
  const ICONS = {
    scanFace: CORNERS + '<path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01"/><path d="M15 9h.01"/>',
    scanEye:
      CORNERS +
      '<circle cx="12" cy="12" r="1"/><path d="M18.944 12.33a1 1 0 0 0 0-.66 7.5 7.5 0 0 0-13.888 0 1 1 0 0 0 0 .66 7.5 7.5 0 0 0 13.888 0"/>',
    aperture:
      '<circle cx="12" cy="12" r="10"/><path d="m14.31 8 5.74 9.94"/><path d="M9.69 8h11.48"/><path d="m7.38 12 5.74-9.94"/><path d="M9.69 16 3.95 6.06"/><path d="M14.31 16H2.83"/><path d="m16.62 12-5.74 9.94"/>',
    users: '<path d="M18 21a8 8 0 0 0-16 0"/><circle cx="10" cy="8" r="5"/><path d="M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3"/>',
    idCard:
      '<path d="M16 10h2"/><path d="M16 14h2"/><path d="M6.17 15a3 3 0 0 1 5.66 0"/><circle cx="9" cy="11" r="2"/><rect x="2" y="5" width="20" height="14" rx="2"/>',
    fileCheck:
      '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m9 15 2 2 4-4"/>',
    shieldCheck: SHIELD + '<path d="m9 12 2 2 4-4"/>',
    shieldAlert: SHIELD + '<path d="M12 8v4"/><path d="M12 16h.01"/>',
    shieldQuestion: SHIELD + '<path d="M9.1 9a3 3 0 0 1 5.82 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    userCheck: '<path d="m16 11 2 2 4-4"/><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>',
    userX:
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m17 8 5 5"/><path d="m22 8-5 5"/>',
    checkCircle: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    xCircle: '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
    alert:
      '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    circleDashed:
      '<path d="M10.1 2.18a10 10 0 0 1 3.8 0"/><path d="M13.9 21.82a10 10 0 0 1-3.8 0"/><path d="M17.61 3.72a10 10 0 0 1 2.69 2.7"/><path d="M2.18 13.9a10 10 0 0 1 0-3.8"/><path d="M20.28 17.61a10 10 0 0 1-2.7 2.69"/><path d="M21.82 10.1a10 10 0 0 1 0 3.8"/><path d="M3.72 6.39a10 10 0 0 1 2.7-2.69"/><path d="M6.39 20.28a10 10 0 0 1-2.69-2.7"/>',
    upload:
      '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
    camera:
      '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    trash:
      '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    loader: '<path d="M21 12a9 9 0 1 1-6.22-8.56"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    sun:
      '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    arrowUpRight: '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
    imagePlus:
      '<path d="M16 5h6"/><path d="M19 2v6"/><path d="M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.5"/><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/><circle cx="9" cy="9" r="2"/>',
    arrows: '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
    sparkles:
      '<path d="M9.94 15.5A2 2 0 0 0 8.5 14.06l-6.14-1.58a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.14a.5.5 0 0 1 .96 0L14.06 8.5A2 2 0 0 0 15.5 9.94l6.14 1.58a.5.5 0 0 1 0 .96L15.5 14.06a2 2 0 0 0-1.44 1.44l-1.58 6.14a.5.5 0 0 1-.96 0z"/>',
    settings:
      '<path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    rotate:
      '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    chevrons: '<path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>',
  }
  const FILLED = {
    play: '<path d="M6 3.8v16.4a1 1 0 0 0 1.5.86l13.6-8.2a1 1 0 0 0 0-1.72L7.5 2.94A1 1 0 0 0 6 3.8Z"/>',
    github:
      '<path d="M12 .3a12 12 0 0 0-3.8 23.38c.6.12.83-.26.83-.57L9 21.07c-3.34.72-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.08-.74.09-.73.09-.73 1.2.09 1.84 1.24 1.84 1.24 1.07 1.83 2.8 1.3 3.49 1 .1-.78.42-1.31.76-1.61-2.66-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.14-.3-.54-1.52.1-3.18 0 0 1-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.28-1.55 3.29-1.23 3.29-1.23.64 1.66.24 2.88.12 3.18a4.65 4.65 0 0 1 1.23 3.22c0 4.61-2.8 5.63-5.48 5.92.42.36.81 1.1.81 2.22l-.01 3.29c0 .31.2.69.82.57A12 12 0 0 0 12 .3"/>',
  }

  function icon(name, cls) {
    const c = "ic" + (cls ? " " + cls : "")
    if (FILLED[name]) {
      return `<svg class="${c}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${FILLED[name]}</svg>`
    }
    return `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`
  }

  /* ======================================================================== */
  /*                                  Helpers                                 */
  /* ======================================================================== */

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;")
  }

  function rec(value) {
    return value && typeof value === "object" && !Array.isArray(value) ? value : null
  }

  function list(value) {
    return Array.isArray(value) ? value.filter((item) => rec(item)) : []
  }

  function num(value) {
    const n =
      typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN
    return Number.isFinite(n) ? n : null
  }

  function str(value) {
    return value == null ? "" : String(value)
  }

  function clamp01(value) {
    const v = value > 1 ? value / 100 : value
    return Math.max(0, Math.min(1, v))
  }

  function pct(value, digits) {
    if (value == null) return "—"
    const p = value <= 1 ? value * 100 : value
    return p.toFixed(digits || 0) + "%"
  }

  /** Engine scores are the probability of the positive class (eyes open, glasses on);
   * show how sure the engine is of the label it returned instead. */
  function certainty(score) {
    const p = score > 1 ? score / 100 : score
    return p >= 0.5 ? p : 1 - p
  }

  function prettyLabel(key) {
    return String(key)
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^./, (c) => c.toUpperCase())
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return bytes + " B"
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + " KB"
    return (bytes / 1024 / 1024).toFixed(1) + " MB"
  }

  function formatTime(ts) {
    return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
  }

  const dimsCache = new Map()
  function loadDims(src) {
    if (!src) return Promise.resolve(null)
    if (dimsCache.has(src)) return dimsCache.get(src)
    const promise = new Promise((resolve) => {
      const image = new Image()
      image.onload = () => resolve({ w: image.naturalWidth, h: image.naturalHeight })
      image.onerror = () => resolve(null)
      image.src = src
    })
    dimsCache.set(src, promise)
    return promise
  }

  function toast(message, kind) {
    const host = document.getElementById("fp-toasts")
    if (!host) return
    const el = document.createElement("div")
    el.className = "toast" + (kind === "error" ? " error" : "")
    el.textContent = message
    host.appendChild(el)
    setTimeout(() => el.remove(), 2600)
  }

  function copyText(text, label) {
    navigator.clipboard
      .writeText(text)
      .then(() => toast(label || "Copied"))
      .catch(() => toast("Couldn't copy to the clipboard.", "error"))
  }

  /* ======================================================================== */
  /*                                   State                                  */
  /* ======================================================================== */

  const tools = SPACE.tools.map((id) => TOOLS[id]).filter(Boolean)
  const state = {
    toolId: tools[0].id,
    slots: {},
    active: {},
    runs: {},
    docOptions: {},
    docSettingsSeen: false,
    langQuery: "",
    langOpen: false,
    busyTool: null,
    view: "summary",
    mod: /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl",
  }
  tools.forEach((t) => {
    state.slots[t.id] = t.slots.map(() => null)
    state.active[t.id] = 0
    if (t.group === "document") state.docOptions[t.id] = cloneDocOptions(DEFAULT_DOC_OPTIONS)
  })
  let fileTarget = 0
  let renderToken = 0
  let settingsFocusLang = false

  const tool = () => TOOLS[state.toolId]
  const samplesFor = (t) => (SPACE.samples && SPACE.samples[t.samples]) || []

  function missingLabels(t, slots) {
    return t.slots.filter((_, i) => !slots[i] && !t.optional.includes(i))
  }

  function firstEmpty(slots) {
    const i = slots.findIndex((s) => !s)
    return i === -1 ? 0 : i
  }

  /* ======================================================================== */
  /*                                   Shell                                  */
  /* ======================================================================== */

  const app = document.getElementById("app")

  function renderShell() {
    document.getElementById("fp-top").innerHTML = `
      <section class="topteaser" aria-label="FaceOnLive">
        <div class="topteaser-inner">
          <div class="tt-left">
            <img class="tt-mark" src="logo.svg" alt="" width="34" height="34" decoding="async">
            <div class="tt-copy">
              <span class="tt-name">FaceOnLive <span class="tt-dim">· ${esc(SPACE.title)}</span></span>
              <span class="tt-tag">Free demo — ship it on your own infrastructure</span>
            </div>
          </div>
          <div class="tt-cta">
            <a class="btn btn-ghost" href="${LINKS.site}" target="_blank" rel="noopener">Visit Website →</a>
            <a class="btn btn-primary" href="${LINKS.portal}" target="_blank" rel="noopener">Open Portal →</a>
            <button class="btn-icon theme-toggle" data-action="theme" aria-label="Toggle dark mode" title="Toggle dark mode">${icon("sun", "sun")}${icon("moon", "moon")}</button>
          </div>
        </div>
      </section>`
    app.innerHTML = `
      <div class="shell">
        ${tools.length > 1 ? '<div class="tabs" role="tablist" aria-label="Demo tools" id="fp-tabs"></div>' : ""}
        <div class="workspace">
          <section class="left" id="fp-left" aria-label="Input"></section>
          <aside class="result-panel" id="fp-result" aria-live="polite" aria-label="Result"></aside>
        </div>
      </div>
      <input type="file" id="fp-file" accept="image/*" class="sr-only" tabindex="-1" aria-hidden="true">
      <dialog class="camera" id="fp-camera">
        <h2>Camera</h2>
        <p>Line up the subject, then capture a still image for this field.</p>
        <video id="fp-video" playsinline muted autoplay></video>
        <p class="cam-error" id="fp-cam-error" hidden>Camera access was blocked. Allow the camera, or upload a file instead.</p>
        <div class="camera-actions">
          <button class="btn btn-outline" data-action="cam-cancel">Cancel</button>
          <button class="btn btn-gradient" data-action="cam-capture">Capture</button>
        </div>
      </dialog>
      <dialog class="settings" id="fp-settings" aria-labelledby="fp-settings-title">
        <div id="fp-settings-body"></div>
      </dialog>
      <div class="toasts" id="fp-toasts"></div>`
  }

  function renderTabs() {
    const host = document.getElementById("fp-tabs")
    if (!host) return
    host.innerHTML = tools
      .map((t) => {
        const on = t.id === state.toolId
        return `<button class="tab ${on ? "is-active" : ""}" role="tab" aria-selected="${on}" data-action="tool" data-tool="${t.id}">
          <span class="tab-icon">${icon(t.icon)}</span>
          <span><span class="tab-label">${esc(t.label)}</span><span class="tab-sub">${esc(t.short)}</span></span>
        </button>`
      })
      .join("")
  }

  /* ======================================================================== */
  /*                                 Workspace                                */
  /* ======================================================================== */

  function renderLeft() {
    const t = tool()
    const slots = state.slots[t.id]
    const active = state.active[t.id]
    const run = state.runs[t.id]
    const busyHere = state.busyTool === t.id
    const multi = t.slots.length > 1
    const missing = missingLabels(t, slots)
    const ready = missing.length === 0
    const need = missing.map((l) => l.toLowerCase())
    const hint =
      need.length === 1 && need[0] === "image"
        ? "Add an image to start"
        : "Add " + need.join(" and ") + " image" + (need.length > 1 ? "s" : "")
    const target = (t.slots[active] || t.slots[0]).toLowerCase()

    const docOpts = t.group === "document" ? state.docOptions[t.id] : null
    const settingsChanged = docOpts ? !isDefaultDocOptions(docOpts) : false
    const settingsOpen = Boolean(document.getElementById("fp-settings")?.open)
    const settingsAttention = !state.docSettingsSeen && !settingsOpen
    const settingsBtn = ""

    document.getElementById("fp-left").innerHTML = `
      <div class="tool-head">
        <span class="tool-icon">${icon(t.icon, "xl")}</span>
        <div class="tool-copy"><h2>${esc(t.label)}</h2><p>${esc(t.description)}</p></div>
        ${settingsBtn}
      </div>
      <div class="inputs ${multi ? "two" : ""}">
        ${t.slots.map((label, i) => inputCard(t, i, label, slots[i], active === i, run, busyHere)).join("")}
      </div>
      <div class="samples">
        <div class="samples-head">
          <b>Sample ${t.group === "document" ? "documents" : "faces"}</b>
          <span>Click to load into <strong>${esc(target)}</strong>${multi ? " · or drag onto either field" : " · or drag onto the field"}</span>
        </div>
        <div class="sample-grid">
          ${samplesFor(t)
            .map((src, i) => {
              const used = slots.map((s, n) => (s && s.sample === src ? n : -1)).filter((n) => n >= 0)
              return `<button class="sample ${t.group === "document" ? "doc" : ""} ${used.length ? "is-used" : ""}" data-action="sample" data-index="${i}" draggable="true" title="Load sample ${i + 1}" aria-label="Load sample ${i + 1} into ${esc(target)}">
                <img src="${esc(src)}" alt="" loading="lazy">
                ${used.length ? `<span class="sample-badge">${multi ? used.map((n) => n + 1).join("·") : "✓"}</span>` : ""}
              </button>`
            })
            .join("")}
        </div>
      </div>
      <div class="runbar">
        <div class="ready">
          <span class="dots">${t.slots.map((_, i) => `<span class="${slots[i] ? "on" : t.optional.includes(i) ? "opt" : ""}"></span>`).join("")}</span>
          <span class="ready-text">${busyHere ? "Waiting for the engine…" : ready ? "<b>Ready to run</b>" : esc(hint)}</span>
        </div>
        <div class="run-right">
          <span class="kbds"><kbd>${state.mod}</kbd><kbd>↵</kbd></span>
          <button class="btn btn-gradient btn-lg" data-action="run" ${state.busyTool || !ready ? "disabled" : ""}>
            ${busyHere ? icon("loader", "spin") : icon("play")} ${busyHere ? "Running…" : esc(t.action)}
          </button>
        </div>
      </div>`
  }

  function inputCard(t, i, label, slot, isActive, run, busyHere) {
    const multi = t.slots.length > 1
    const maxH = multi ? 250 : 380
    const boxes = run && !busyHere ? inputBoxes(t.id, run.raw, i) : []
    const body = slot
      ? `<div class="fit ${busyHere ? "scanning" : ""}" style="${fitStyle(slot.dims, maxH)}">
           <img src="${esc(slot.preview)}" alt="${esc(label)}">
           ${slot.dims ? boxes.map((b, n) => markHtml(b, slot.dims, String(n + 1), "brand")).join("") : ""}
         </div>
         <span class="file-meta">${esc(slot.sample ? "Sample image" : slot.file.name)} · ${formatBytes(slot.file.size)}${slot.dims ? ` · ${slot.dims.w}×${slot.dims.h}` : ""}</span>`
      : `<button class="dropzone" data-action="browse" data-slot="${i}">
           <span class="dz-icon">${icon("imagePlus", "lg")}</span>
           <span class="dz-title">Drop an image or click to browse</span>
           <span class="dz-sub">${isActive ? "You can also paste, use the camera, or pick a sample" : "JPG, PNG or WebP"}</span>
         </button>`
    return `
      <div class="input-card ${isActive ? "is-active" : ""}" data-action="activate" data-slot="${i}">
        <div class="input-head">
          <div class="input-title">
            ${multi ? `<span class="slot-num">${i + 1}</span>` : ""}
            <span class="label">${esc(label)}</span>
            ${t.optional.includes(i) ? '<span class="optional">Optional</span>' : ""}
          </div>
          <div class="input-actions">
            <button class="btn-icon" data-action="browse" data-slot="${i}" title="Upload image" aria-label="Upload ${esc(label.toLowerCase())} image">${icon("upload")}</button>
            <button class="btn-icon" data-action="camera" data-slot="${i}" title="Capture with camera" aria-label="Capture with camera">${icon("camera")}</button>
            ${slot ? `<button class="btn-icon" data-action="clear" data-slot="${i}" title="Remove image" aria-label="Remove image">${icon("trash")}</button>` : ""}
          </div>
        </div>
        <div class="stage ${slot ? "filled" : ""}" data-drop="${i}" style="min-height:${maxH}px">${body}</div>
      </div>`
  }

  function fitStyle(dims, maxH) {
    const r = dims ? dims.w / dims.h : 4 / 3
    return `aspect-ratio:${r};width:min(100%, ${Math.round(maxH * r)}px)`
  }

  /* ======================================================================== */
  /*                                  Inputs                                  */
  /* ======================================================================== */

  function writeSlot(i, slot) {
    const t = tool()
    const copy = state.slots[t.id].slice()
    copy[i] = slot
    state.slots[t.id] = copy
    // A result only belongs to the inputs it was produced from.
    delete state.runs[t.id]
    return copy
  }

  async function fillSlot(i, file, sample) {
    const preview = sample || URL.createObjectURL(file)
    const dims = await loadDims(preview)
    const after = writeSlot(i, { file, preview, sample: sample || null, dims })
    const next = after.findIndex((s) => !s)
    state.active[state.toolId] = next === -1 ? i : next
    renderLeft()
    renderResult()
  }

  function loadFile(i, file) {
    if (!file || !String(file.type).startsWith("image/")) {
      toast("That file isn't an image.", "error")
      return
    }
    fillSlot(i, file, null)
  }

  async function loadSample(i, src) {
    try {
      const response = await fetch(src)
      const blob = await response.blob()
      const name = src.split("/").pop() || "sample.jpg"
      fillSlot(i, new File([blob], name, { type: blob.type || "image/jpeg" }), src)
    } catch (error) {
      toast("Couldn't load that sample.", "error")
    }
  }

  /* ======================================================================== */
  /*                           Document settings dialog                       */
  /* ======================================================================== */

  function docOptions() {
    const t = tool()
    return state.docOptions[t.id] || cloneDocOptions(DEFAULT_DOC_OPTIONS)
  }

  function patchDocOptions(partial) {
    const t = tool()
    if (t.group !== "document") return
    state.docOptions[t.id] = { ...cloneDocOptions(docOptions()), ...partial }
  }

  function langByToken(token) {
    return DOC_LANGUAGES.find((item) => item.token === token)
  }

  function filteredLanguages() {
    const q = state.langQuery.trim().toLowerCase()
    if (!q) return DOC_LANGUAGES
    return DOC_LANGUAGES.filter(
      (item) => item.label.toLowerCase().includes(q) || item.token.toLowerCase().includes(q)
    )
  }

  function toggleHtml(key, checked, label, hint) {
    return `<button type="button" class="toggle" role="switch" aria-checked="${checked}" data-action="opt-toggle" data-key="${esc(key)}">
      <span class="toggle-copy"><span class="toggle-label">${esc(label)}</span>${hint ? `<span class="toggle-hint">${esc(hint)}</span>` : ""}</span>
      <span class="toggle-track"><span class="toggle-thumb"></span></span>
    </button>`
  }

  function renderSettings() {
    const host = document.getElementById("fp-settings-body")
    const dialog = document.getElementById("fp-settings")
    if (!host || !dialog || !dialog.open) return
    const t = tool()
    if (t.group !== "document") {
      dialog.close()
      return
    }
    const options = docOptions()
    const changed = !isDefaultDocOptions(options)
    const showResponse = t.id === "doc-process"
    const selected = options.lang.map(langByToken).filter(Boolean)
    const matches = filteredLanguages().slice(0, 80)
    const query = state.langQuery

    host.innerHTML = `
      <div class="settings-head">
        <span class="settings-title-wrap">
          <span class="settings-glyph">${icon("settings")}</span>
          <span>
            <h2 id="fp-settings-title">Settings${changed ? '<span class="settings-badge">Custom</span>' : ""}</h2>
            <p>Request options sent to the DocumentReader SDK</p>
          </span>
        </span>
        <div class="settings-head-actions">
          ${changed ? `<button type="button" class="btn btn-ghost btn-sm" data-action="opt-reset">${icon("rotate", "sm")} Reset</button>` : ""}
          <button type="button" class="btn-icon" data-action="settings-close" aria-label="Close settings" title="Close">${icon("x")}</button>
        </div>
      </div>
      <div class="settings-body">
        ${
          showResponse
            ? `<section class="settings-section">
                <p class="settings-kicker">Pipeline modules</p>
                <div class="toggle-grid two">
                  ${DOC_RESPONSE_MODULES.map((module) =>
                    toggleHtml("response." + module.key, options.response[module.key], module.label, module.hint)
                  ).join("")}
                </div>
              </section>`
            : ""
        }
        <section class="settings-section">
          <p class="settings-kicker">OCR languages</p>
          <div class="lang-box ${state.langOpen ? "is-open" : ""}">
            <div class="lang-chips" data-action="lang-focus">
              ${selected
                .map(
                  (language) => `<span class="lang-chip">
                    <span>${esc(language.label)}</span>
                    <button type="button" class="lang-chip-x" data-action="lang-remove" data-token="${esc(language.token)}" aria-label="Remove ${esc(language.label)}">${icon("x", "sm")}</button>
                  </span>`
                )
                .join("")}
              <input class="lang-input" id="fp-lang-input" type="text" autocomplete="off" spellcheck="false"
                placeholder="${selected.length ? "Add language…" : "Search languages…"}"
                value="${esc(query)}" data-action="lang-input">
              <button type="button" class="btn-icon lang-toggle" data-action="lang-toggle" aria-label="Open language list">${icon("chevrons", "sm")}</button>
            </div>
            ${
              state.langOpen
                ? `<div class="lang-menu" role="listbox" aria-label="Languages">
                    ${
                      matches.length
                        ? matches
                            .map((language) => {
                              const on = options.lang.includes(language.token)
                              return `<button type="button" class="lang-option ${on ? "is-on" : ""}" role="option" aria-selected="${on}" data-action="lang-pick" data-token="${esc(language.token)}">
                                <span class="lang-check">${on ? icon("checkCircle", "sm") : ""}</span>
                                <span class="lang-name">${esc(language.label)}</span>
                                <span class="lang-token">${esc(language.token)}</span>
                              </button>`
                            })
                            .join("")
                        : `<div class="lang-empty">No languages found.</div>`
                    }
                    ${DOC_LANGUAGES.length > 80 && !query.trim() ? `<div class="lang-more">Type to search all ${DOC_LANGUAGES.length} languages</div>` : ""}
                  </div>`
                : ""
            }
          </div>
          <p class="settings-hint">${
            options.lang.length
              ? `${options.lang.length} selected — sent as lang / LCID filter.`
              : "Leave empty for all languages (no LCID filter)."
          }</p>
        </section>
        <section class="settings-section">
          <p class="settings-kicker">Image-quality checks</p>
          <div class="toggle-grid three">
            ${DOC_QA_CHECKS.map((check) =>
              toggleHtml("checks." + check.key, options.checks[check.key], check.label, check.hint)
            ).join("")}
          </div>
        </section>
        <section class="settings-section">
          <p class="settings-kicker">Behaviour</p>
          <div class="toggle-grid two">
            ${toggleHtml("checksStrict", options.checksStrict, "Strict image quality", "Failed QA fails overall status")}
            ${toggleHtml("verifyStrict", options.verifyStrict, "Strict authenticity", "Stricter security status")}
            ${toggleHtml("cropped", options.cropped, "Already cropped", "Skip document locate")}
            ${toggleHtml("mergeNames", options.mergeNames, "Merge names", "Prefer the longest name spelling")}
          </div>
        </section>
        <section class="settings-section">
          <p class="settings-kicker">Quality thresholds</p>
          <div class="num-grid">
            <label class="num-field">Min DPI<input type="number" min="0" max="1200" value="${options.minDpi}" data-action="opt-number" data-key="minDpi"></label>
            <label class="num-field">Max tilt (°)<input type="number" min="0" max="90" value="${options.maxTilt}" data-action="opt-number" data-key="maxTilt"></label>
            <label class="num-field">Edge margin (%)<input type="number" min="0" max="100" value="${options.margin}" data-action="opt-number" data-key="margin"></label>
          </div>
        </section>
      </div>`

    if (settingsFocusLang) {
      const input = document.getElementById("fp-lang-input")
      if (input) {
        input.focus()
        const end = input.value.length
        input.setSelectionRange(end, end)
      }
      settingsFocusLang = false
    }
  }

  function openSettings() {
    const dialog = document.getElementById("fp-settings")
    if (!dialog) return
    state.docSettingsSeen = true
    state.langQuery = ""
    state.langOpen = false
    if (!dialog.open) dialog.showModal()
    renderSettings()
    renderLeft()
  }

  function closeSettings() {
    const dialog = document.getElementById("fp-settings")
    if (dialog && dialog.open) dialog.close()
    state.langOpen = false
    state.langQuery = ""
    renderLeft()
  }

  /* ======================================================================== */
  /*                                    Run                                   */
  /* ======================================================================== */

  async function analyze() {
    if (state.busyTool) return
    const t = tool()
    const inputs = state.slots[t.id]
    const needed = missingLabels(t, inputs)
    if (needed.length) {
      toast("Add " + needed.join(" and ").toLowerCase() + " first.", "error")
      state.active[t.id] = firstEmpty(inputs)
      renderLeft()
      return
    }

    state.busyTool = t.id
    state.view = "summary"
    renderLeft()
    renderResult()

    const started = performance.now()
    let http = null
    let raw = null
    let error = null
    try {
      const body = new FormData()
      inputs.forEach((slot, i) => {
        if (slot) body.append(t.fields[i], slot.file, `${t.id}-${i}.png`)
      })
      if (t.flags) Object.entries(t.flags).forEach(([k, v]) => body.append(k, v))
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
      try {
        const response = await fetch(API + t.endpoint, { method: "POST", body, signal: controller.signal })
        http = response.status
        const text = await response.text()
        try {
          raw = text ? JSON.parse(text) : {}
        } catch (parseError) {
          throw new Error(`The API returned a non-JSON response (HTTP ${response.status}).`)
        }
        if (!response.ok) {
          const r = rec(raw)
          throw new Error((r && (r.message || r.error)) || `The API returned HTTP ${response.status}.`)
        }
        const envelope = rec(raw) || {}
        if (envelope.ok === false) {
          error = envelope.message || `The SDK engine returned ${envelope.status || "an error"}.`
        }
      } finally {
        clearTimeout(timer)
      }
      // doc-read: fetch document authenticity as a best-effort second call
      if (t.id === "doc-read" && !error && rec(raw) && inputs[0]) {
        try {
          const ab = new FormData()
          ab.append("image", inputs[0].file, "doc-front.png")
          const ctrl2 = new AbortController()
          const tm2 = setTimeout(() => ctrl2.abort(), REQUEST_TIMEOUT_MS)
          try {
            const resp2 = await fetch(API + "/documents/liveness", { method: "POST", body: ab, signal: ctrl2.signal })
            const txt2 = await resp2.text()
            if (resp2.ok && txt2) raw._authenticity = JSON.parse(txt2)
          } finally {
            clearTimeout(tm2)
          }
        } catch (authErr) {
          /* authenticity is optional — ignore failures */
        }
      }
    } catch (err) {
      const message = (err && err.message) || "Something went wrong."
      if (err && err.name === "AbortError") {
        error = `The request timed out after ${REQUEST_TIMEOUT_MS / 1000} seconds.`
      } else if (message === "Failed to fetch" || message === "Load failed" || message.startsWith("NetworkError")) {
        error = `Couldn't reach the FaceOnLive API at ${API.replace(/^https?:\/\//, "")}. Check your connection and try again.`
      } else {
        error = message
      }
    }

    const run = { toolId: t.id, at: Date.now(), ms: Math.round(performance.now() - started), http, raw, error, slots: inputs }
    // Attach the result only if the inputs did not change while it was running.
    if (state.slots[t.id] === inputs) state.runs[t.id] = run
    state.busyTool = null
    renderLeft()
    renderResult()
    if (window.matchMedia("(max-width: 999px)").matches && state.toolId === t.id) {
      document.getElementById("fp-result").scrollIntoView({ behavior: "smooth", block: "start" })
    }
  }

  /* ======================================================================== */
  /*                                Result panel                              */
  /* ======================================================================== */

  function renderResult() {
    const t = tool()
    const run = state.runs[t.id]
    const busyHere = state.busyTool === t.id
    const status = busyHere ? "running" : !run ? "idle" : run.error ? "error" : "success"
    const statusLabel = { idle: "Idle", running: "Running", success: "Success", error: "Error" }[status]
    const hasJson = run && run.raw != null
    const panel = document.getElementById("fp-result")
    panel.innerHTML = `
      <div class="result-head">
        <div><p class="result-title">Result</p><p class="result-sub">${esc(t.label)}</p></div>
        <span class="status ${status}"><i></i>${statusLabel}</span>
      </div>
      ${
        run && !busyHere
          ? `<div class="result-meta">
              <span class="meta-left">
                ${run.http != null ? `<span class="${run.http < 300 ? "ok" : "bad"}">HTTP ${run.http}</span>` : '<span class="bad">No response</span>'}
                <span>${run.ms} ms</span>
                <span class="hide-sm">${esc(formatTime(run.at))}</span>
              </span>
              <span class="meta-right">
                <span class="seg">
                  <button data-action="view" data-view="summary" class="${state.view === "summary" ? "is-on" : ""}" ${hasJson ? "" : "disabled"}>Summary</button>
                  <button data-action="view" data-view="json" class="${state.view === "json" ? "is-on" : ""}" ${hasJson ? "" : "disabled"}>JSON</button>
                </span>
                <button class="btn-icon" data-action="copy-json" title="Copy JSON" aria-label="Copy the JSON response" ${hasJson ? "" : "disabled"}>${icon("copy")}</button>
              </span>
            </div>`
          : ""
      }
      <div class="result-body" id="fp-result-body">${busyHere ? busyHtml(t) : !run ? emptyHtml(t) : ""}</div>`
    if (run && !busyHere) fillResultBody(run)
  }

  async function fillResultBody(run) {
    const token = ++renderToken
    let html = run.error ? errorCard(run.error) : ""
    if (run.raw != null) html += state.view === "json" ? jsonHtml(run.raw) : await summaryHtml(run)
    if (token !== renderToken) return
    const body = document.getElementById("fp-result-body")
    if (body) body.innerHTML = html || '<p class="note">The API returned an empty result.</p>'
  }

  function busyHtml(t) {
    return `<div class="busy-card">${icon("loader", "spin")}<div><b>Analyzing…</b><span>POST ${esc(t.endpoint)}</span></div></div>
      <div class="skel" style="height:112px"></div>
      <div class="skel" style="height:14px;width:66%"></div>
      <div class="skel" style="height:14px;width:50%"></div>
      <div class="skel" style="height:96px"></div>`
  }

  function emptyHtml(t) {
    const steps = [
      "Pick a sample, upload, paste, or use the camera",
      `Press Run — or ${state.mod} + Enter`,
      "Read the summary or the raw JSON",
    ]
    return `<div class="empty">
      <span class="empty-icon">${icon("sparkles", "lg")}</span>
      <h2>No result yet</h2>
      <p>Load ${t.slots.length > 1 ? "the images" : "an image"}, then run ${esc(t.label)}. The result shows up here.</p>
      <ol class="steps">${steps.map((s, i) => `<li><b>${i + 1}</b>${esc(s)}</li>`).join("")}</ol>
    </div>`
  }

  function errorCard(message) {
    return `<div class="error-card">${icon("alert")}<div><b>Couldn't get a result</b><p>${esc(message)}</p></div></div>`
  }

  function jsonHtml(raw) {
    // Long strings (usually base64 images) are shortened for reading; Copy keeps them intact.
    const text = JSON.stringify(
      raw,
      (_key, value) =>
        typeof value === "string" && value.length > 240
          ? `${value.slice(0, 96)}… (${value.length.toLocaleString()} chars)`
          : value,
      2
    )
    const re = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g
    let out = ""
    let last = 0
    let match
    while ((match = re.exec(text))) {
      out += esc(text.slice(last, match.index))
      if (match[1]) out += `<span class="${match[2] ? "k" : "s"}">${esc(match[1])}</span>${match[2] ? esc(match[2]) : ""}`
      else if (match[3]) out += `<span class="b">${match[3]}</span>`
      else if (match[4]) out += `<span class="n">${match[4]}</span>`
      last = re.lastIndex
    }
    out += esc(text.slice(last))
    return `<pre class="json">${out}</pre>`
  }

  /* ======================================================================== */
  /*                           Result data accessors                          */
  /* ======================================================================== */

  function envelope(raw) {
    const data = rec(raw) || {}
    const result = rec(data.result) || data
    const sdk = rec(data.sdk)
    const sdkBody = sdk && rec(sdk.data) && (sdk.success != null || sdk.code != null) ? rec(sdk.data) : sdk
    return { data, result, sdk, sdkBody }
  }

  function asBox(value) {
    const r = rec(value)
    if (!r) return null
    const x = num(r.x)
    const y = num(r.y)
    const w = num(r.width != null ? r.width : r.w)
    const h = num(r.height != null ? r.height : r.h)
    if (x != null && y != null && w != null && h != null) return { x, y, width: w, height: h }
    const left = num(r.left)
    const top = num(r.top)
    const right = num(r.right)
    const bottom = num(r.bottom)
    if (left != null && top != null && right != null && bottom != null && right > left && bottom > top) {
      return { x: left, y: top, width: right - left, height: bottom - top }
    }
    return null
  }

  function pixelBox(box, w, h) {
    const normalized = box.x <= 1.5 && box.y <= 1.5 && box.width <= 1.5 && box.height <= 1.5
    return normalized ? { x: box.x * w, y: box.y * h, width: box.width * w, height: box.height * h } : box
  }

  function normalizeKeys(attrs) {
    const out = {}
    Object.entries(attrs || {}).forEach(([key, value]) => {
      const camel = key.charAt(0).toLowerCase() + key.slice(1)
      out[camel === "age" ? "ageYears" : camel] = value
    })
    return out
  }

  function readFace(face) {
    const pose = rec(face.facePose) || rec(face.pose)
    return {
      box: asBox(face.faceRegion) || asBox(face.box) || asBox(face.bbox) || asBox(face.region),
      points: list(face.facePoints)
        .map((p) => ({ x: num(p.x), y: num(p.y) }))
        .filter((p) => p.x != null && p.y != null),
      pose: pose ? { yaw: num(pose.yaw), pitch: num(pose.pitch), roll: num(pose.roll) } : null,
      attrs: normalizeKeys(rec(face.attributes) || rec(face.traits)),
    }
  }

  function facesOf(result, sdk) {
    const fromResult = list(result.faces)
    if (fromResult.length) return fromResult.map(readFace)
    return list(sdk && sdk.data).map(readFace)
  }

  function facesInImage(result, sdk, imageId) {
    const detects = list(result.detects).length ? list(result.detects) : list(sdk && sdk.detects)
    const block = detects.find((d) => num(d.imageId) === imageId) || detects[imageId]
    return list(block && block.faces)
  }

  function inputBoxes(toolId, raw, slotIndex) {
    const r = rec(raw)
    if (!r) return []
    if (toolId === "compare") {
      const f = slotIndex === 0 ? rec(r.face1) : slotIndex === 1 ? rec(r.face2) : null
      const box = f && boxOf(f.box)
      return box ? [box] : []
    }
    return []
  }

  /** "Neutral Â· 89%" -> "Neutral" (the engine's separator arrives mis-encoded). */
  function cleanLabel(value) {
    return str(value).replace(/Â·/g, "·").replace(/\s+/g, " ").trim().split("·")[0].trim()
  }

  function readAttr(value) {
    const r = rec(value)
    const raw = r ? (r.value != null ? r.value : r.result != null ? r.result : r.label) : value
    if (raw == null || raw === "") return null
    return { label: cleanLabel(raw), score: num(r ? (r.confidence != null ? r.confidence : r.score) : null) }
  }

  function attr(attrs, ...keys) {
    for (const key of keys) {
      const value = readAttr(attrs[key])
      if (value) return value
    }
    return null
  }

  function parseEmotions(value) {
    const r = rec(value)
    return str(r ? r.value : value)
      .replace(/Â·/g, "")
      .split(/\r?\n/)
      .map((line) => line.trim().match(/^(.+?)\s+(\d+(?:\.\d+)?)\s*%$/))
      .filter(Boolean)
      .map((m) => ({ label: m[1].trim(), pct: Number(m[2]) }))
      .sort((a, b) => b.pct - a.pct)
  }

  /* ======================================================================== */
  /*                              Result components                           */
  /* ======================================================================== */

  const TONE_HEX = { success: "#f97316", danger: "#ef4444", warning: "#eab308", brand: "#f97316", neutral: "#94a3b8" }

  function hero(o) {
    return `<div class="hero tone-${o.tone}">
      <div class="hero-row">
        <span class="hero-icon">${icon(o.icon, "lg")}</span>
        <div class="hero-text">
          ${o.eyebrow ? `<p class="eyebrow">${esc(o.eyebrow)}</p>` : ""}
          <p class="hero-title">${esc(o.title)}</p>
          ${o.subtitle ? `<p class="hero-sub">${esc(o.subtitle)}</p>` : ""}
        </div>
        ${o.metric || ""}
      </div>
      ${o.extra ? `<div class="hero-extra">${o.extra}</div>` : ""}
    </div>`
  }

  let ringSeq = 0
  function ring(value, o) {
    o = o || {}
    const size = 72
    const stroke = 7
    const r = (size - stroke) / 2 - 1
    const c = 2 * Math.PI * r
    const v = clamp01(value)
    const center = size / 2
    const tone = o.tone || "brand"
    const pct = Math.round(v * 100)
    const hex = TONE_HEX[tone] || TONE_HEX.brand
    const tick = o.threshold != null ? `<s class="statm-tick" style="left:${clamp01(o.threshold) * 100}%"></s>` : ""
    // distinct metric: a bold stat tile with a thin progress rail (not a donut)
    return `<div class="statm tone-${tone}">
      <b class="statm-num">${pct}<small>%</small></b>
      ${o.label ? `<span class="statm-label">${esc(o.label)}</span>` : ""}
      <span class="statm-rail"><i style="width:${pct}%;background:${hex}"></i>${tick}</span>
    </div>`
  }

  // a plain value stat (e.g. an age), same visual family as ring()
  function statValue(value, unit, label, tone) {
    tone = tone || "brand"
    return `<div class="statm tone-${tone}">
      <b class="statm-num">${esc(String(value))}${unit ? `<small>${esc(unit)}</small>` : ""}</b>
      ${label ? `<span class="statm-label">${esc(label)}</span>` : ""}
    </div>`
  }

  function meter(value, o) {
    o = o || {}
    const tone = o.tone || "brand"
    return `<div class="meter tone-${tone} ${o.thin ? "thin" : ""}">
      <div class="meter-fill" style="width:${clamp01(value) * 100}%"></div>
      ${o.threshold != null ? `<span class="meter-tick" style="left:${clamp01(o.threshold) * 100}%"></span>` : ""}
    </div>`
  }

  function section(title, body, aside) {
    return `<section class="sec"><div class="sec-head"><p class="sec-title">${esc(title)}</p>${aside ? `<span class="sec-aside">${aside}</span>` : ""}</div>${body}</section>`
  }

  function tile(label, value, hint, warn) {
    return `<div class="tile"><p class="tile-label">${esc(label)}</p><p class="tile-value ${warn ? "warn" : ""}">${esc(value)}</p>${hint ? `<p class="tile-hint">${esc(hint)}</p>` : ""}</div>`
  }

  const CHECK = {
    pass: { icon: "checkCircle", label: "Passed" },
    fail: { icon: "xCircle", label: "Failed" },
    warn: { icon: "alert", label: "Warning" },
    skip: { icon: "circleDashed", label: "Not checked" },
  }

  function checkStatus(value) {
    if (value === true) return "pass"
    if (value === false) return "fail"
    const n = num(value)
    if (n === 1) return "pass"
    if (n === 0) return "fail"
    if (n === 2) return "skip"
    const text = str(value).toLowerCase()
    if (["pass", "passed", "success", "ok", "true", "valid"].includes(text)) return "pass"
    if (["fail", "failed", "false", "invalid", "error"].includes(text)) return "fail"
    if (["warn", "warning", "review"].includes(text)) return "warn"
    return "skip"
  }

  function checkList(items) {
    if (!items.length) return ""
    return `<ul class="checks">${items
      .map(
        (item) => `<li>
          <span class="st-${item.status}">${icon(CHECK[item.status].icon)}</span>
          <div class="check-text"><b>${esc(item.title)}</b>${item.detail ? `<span>${esc(item.detail)}</span>` : ""}</div>
          <span class="check-value st-${item.status}">${esc(item.value || CHECK[item.status].label)}</span>
        </li>`
      )
      .join("")}</ul>`
  }

  function tally(items) {
    const counted = items.filter((i) => i.status !== "skip")
    return { passed: counted.filter((i) => i.status === "pass").length, total: counted.length }
  }

  function markHtml(box, dims, label, tone) {
    const b = pixelBox(box, dims.w, dims.h)
    const top = b.y / dims.h
    return `<div class="mark tone-${tone || "brand"}" style="left:${(b.x / dims.w) * 100}%;top:${top * 100}%;width:${(b.width / dims.w) * 100}%;height:${(b.height / dims.h) * 100}%">
      ${label ? `<span class="mark-label ${top < 0.07 ? "inside" : ""}">${esc(label)}</span>` : ""}
    </div>`
  }

  /** The analysed image with boxes, landmarks and an optional stamp drawn on top. */
  function annotated(src, dims, o) {
    o = o || {}
    const maxH = o.maxH || 300
    const marks = (o.marks || []).map((m) => markHtml(m.box, dims, m.label, m.tone)).join("")
    const points = (o.points || [])
      .map((p) => `<span class="pt" style="left:${(p.x / dims.w) * 100}%;top:${(p.y / dims.h) * 100}%"></span>`)
      .join("")
    const stamp = o.stamp ? `<span class="stamp tone-${o.stamp.tone}">${esc(o.stamp.text)}</span>` : ""
    return `<figure class="annot">
      <div class="annot-frame checker">
        <div class="fit" style="${fitStyle(dims, maxH)}"><img src="${esc(src)}" alt="">${marks}${points}${stamp}</div>
      </div>
      ${o.caption ? `<figcaption>${esc(o.caption)}</figcaption>` : ""}
    </figure>`
  }

  /** A square crop of one face, done with CSS so it works for any image source. */
  function faceThumb(src, dims, box, size) {
    size = size || 72
    if (!src) {
      return `<div class="thumb" style="width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;color:var(--muted-fg)">${icon("scanFace", "lg")}</div>`
    }
    if (!dims || !box) {
      return `<div class="thumb" style="width:${size}px;height:${size}px;background-image:url(&quot;${esc(src)}&quot;);background-size:cover;background-position:center"></div>`
    }
    const b = pixelBox(box, dims.w, dims.h)
    const side = Math.max(b.width, b.height) * 1.35
    const left = b.x + b.width / 2 - side / 2
    const top = b.y + b.height / 2 - side / 2
    const s = size / side
    return `<div class="thumb" style="width:${size}px;height:${size}px;background-image:url(&quot;${esc(src)}&quot;);background-size:${dims.w * s}px ${dims.h * s}px;background-position:${-left * s}px ${-top * s}px"></div>`
  }

  /* ======================================================================== */
  /*                                  Summaries                               */
  /* ======================================================================== */

  async function summaryHtml(run) {
    const raw = rec(run.raw) || {}
    const slots = run.slots
    if (run.toolId === "liveness") return livenessView(raw, slots)
    if (run.toolId === "age") return ageView(raw, slots)
    if (run.toolId === "compare") return compareView(raw, slots)
    if (run.toolId === "doc-read") return docReadView(raw, slots, TOOLS[run.toolId].slots)
    if (run.toolId === "verify") return verifyView(raw, slots)
    return ""
  }

  function previewOf(slots, i) {
    return (slots[i] && slots[i].preview) || null
  }

  /* ------------------------------------------------------------ result views */

  function boxOf(value) {
    const b = rec(value)
    if (!b) return null
    const x1 = num(b.x1),
      y1 = num(b.y1),
      x2 = num(b.x2),
      y2 = num(b.y2)
    if (x1 != null && y1 != null && x2 != null && y2 != null && x2 > x1 && y2 > y1) {
      return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 }
    }
    return asBox(b)
  }

  function warnings(r) {
    const w = Array.isArray(r.warnings) ? r.warnings.filter(Boolean) : []
    if (!w.length) return ""
    return section(
      "Warnings",
      `<ul class="checks">${w
        .map((m) => `<li><span class="st-warn">${icon("alert")}</span><div class="check-text"><b>${esc(str(m))}</b></div></li>`)
        .join("")}</ul>`
    )
  }

  /* -------------------------------------------------------------- liveness */

  async function livenessView(r, slots) {
    const decision = str(r.decision)
    const score = num(r.score)
    const threshold = num(rec(r.policy) && r.policy.threshold)
    const src = previewOf(slots, 0)
    const dims = await loadDims(src)
    if (decision === "no_face" || (score == null && !decision)) {
      return (
        hero({ tone: "warning", icon: "scanFace", title: "No face found", subtitle: "Use a clear, front-facing selfie with one visible face." }) +
        (src && dims ? section("Image", annotated(src, dims)) : "")
      )
    }
    const pass = decision === "live"
    const tone = pass ? "success" : "danger"
    let html = hero({
      tone,
      icon: pass ? "userCheck" : "userX",
      eyebrow: "Liveness · passive PAD",
      title: pass ? "Live person" : "Spoof detected",
      subtitle: `Engine decision: ${decision || "—"}${num(r.faces_detected) != null ? ` · ${r.faces_detected} face${r.faces_detected === 1 ? "" : "s"}` : ""}`,
      metric: score != null ? ring(score, { tone, threshold, label: "Live" }) : "",
    })
    if (src && dims) html += section("Result image", annotated(src, dims, { stamp: { text: pass ? "Live" : "Spoof", tone } }))
    if (score != null) {
      html += section(
        "Liveness score",
        `<div class="card pad tone-${tone}"><div class="score-line"><span>Probability of a live capture</span><b>${pct(score, 2)}</b></div>${meter(score, { tone, threshold })}<div class="scale"><span>0%</span>${threshold != null ? `<span class="mid" style="left:${clamp01(threshold) * 100}%">Threshold ${pct(threshold)}</span>` : ""}<span class="end">100%</span></div></div>`
      )
    }
    html += section(
      "What this means",
      `<p class="explain">${
        pass
          ? "The engine accepted this as a live person in front of the camera — not a printed photo, a screen replay, or a mask."
          : "The engine did not accept this as a live capture. Common causes are a printed photo, a photo shown on a screen, a mask, or a re-photographed or heavily compressed image."
      }</p>`
    )
    return html + warnings(r)
  }

  /* --------------------------------------------------------------------- age */

  async function ageView(r, slots) {
    const est = num(r.estimated_age)
    const minA = num(r.minimum_age)
    const decision = str(r.decision)
    const prob = num(r.probability_at_least_minimum)
    const src = previewOf(slots, 0)
    const dims = await loadDims(src)
    if (num(r.faces_detected) === 0 || (est == null && !decision)) {
      return (
        hero({ tone: "warning", icon: "scanFace", title: "No face found", subtitle: "Use a clear, front-facing selfie with one visible face." }) +
        (src && dims ? section("Image", annotated(src, dims)) : "")
      )
    }
    const pass = decision === "pass"
    const tone = decision === "fail" ? "danger" : pass ? "success" : "warning"
    let html = hero({
      tone,
      icon: "scanFace",
      eyebrow: "Face attribute · age",
      title: est != null ? `About ${est} years old` : "Age estimated",
      subtitle: minA != null ? `Minimum age ${minA} · ${pass ? "clears the gate" : "send to document check"}` : "Estimated from the face",
      metric: est != null ? statValue(est, "yr", "est. age", tone) : "",
    })
    if (src && dims) html += section("Face", annotated(src, dims, { stamp: { text: est != null ? est + " yr" : "age", tone } }))
    const rows = []
    if (est != null) rows.push(["Estimated age", est + " years"])
    if (minA != null) rows.push(["Minimum age", minA + " years"])
    if (decision) rows.push(["Screening", pass ? "Clears minimum" : decision === "fail" ? "Below minimum" : "Borderline — review"])
    if (prob != null) rows.push(["Probability ≥ minimum", pct(prob, 1)])
    const mlr = str(r.most_likely_range)
    if (mlr) rows.push(["Most likely range", mlr])
    if (rows.length)
      html += section("Age screening", `<dl class="facts wide">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(String(v))}</dd></div>`).join("")}</dl>`)
    html += section(
      "What this means",
      `<p class="explain">Age is estimated from facial appearance — use it to screen sign-ups and send anyone not clearly above the minimum to a document check. It is a screening signal, not a proof of age.</p>`
    )
    return html + warnings(r)
  }

  /* ----------------------------------------------------------------- compare */

  async function compareView(r, slots) {
    const decision = str(r.decision)
    const sim = num(r.similarity)
    const thr = num(rec(r.policy) && r.policy.threshold)
    const threshold = thr != null ? thr : 0.67
    const refSrc = previewOf(slots, 0)
    const candSrc = previewOf(slots, 1)
    const [refDims, candDims] = await Promise.all([loadDims(refSrc), loadDims(candSrc)])
    const box1 = boxOf(rec(r.face1) && r.face1.box)
    const box2 = boxOf(rec(r.face2) && r.face2.box)
    if (decision === "no_face" || sim == null) {
      const miss = num(r.faces_in_image1) === 0 ? "reference" : num(r.faces_in_image2) === 0 ? "candidate" : null
      return (
        hero({
          tone: "warning",
          icon: "scanFace",
          title: miss ? `No face in the ${miss} photo` : "No comparison returned",
          subtitle: "Both photos need one clearly visible face.",
        }) +
        (refSrc && refDims && candSrc && candDims
          ? section("Images", `<div class="annot-pair">${annotated(refSrc, refDims, { maxH: 150, caption: "Reference" })}${annotated(candSrc, candDims, { maxH: 150, caption: "Candidate" })}</div>`)
          : "")
      )
    }
    const same = decision === "match"
    const tone = same ? "success" : "danger"
    let html = hero({
      tone,
      icon: same ? "userCheck" : "userX",
      eyebrow: "Face matching · 1:1",
      title: same ? "Same person" : "Different people",
      subtitle: `Similarity ${pct(sim, 2)} · threshold ${pct(threshold)}`,
      metric: ring(sim, { tone, threshold, label: "Match" }),
    })
    html += `<div class="card match-pair tone-${tone}">
      <div class="match-face">${faceThumb(refSrc, refDims, box1, 96)}Reference</div>
      <div class="match-link"><span class="circle">${icon("arrows")}</span><b>${pct(sim, 1)}</b></div>
      <div class="match-face">${faceThumb(candSrc, candDims, box2, 96)}Candidate</div>
    </div>`
    html += section(
      "Similarity",
      `<div class="card pad tone-${tone}">${meter(sim, { tone, threshold })}<div class="scale"><span>0%</span><span class="mid" style="left:${clamp01(threshold) * 100}%">Threshold ${pct(threshold)}</span><span class="end">100%</span></div><p class="note" style="margin-top:8px;font-size:12px">${
        same
          ? "The score is at or above the threshold, so the engine treats both photos as the same person."
          : "The score is below the threshold, so the engine treats these as different people."
      }</p></div>`
    )
    if (refSrc && refDims && candSrc && candDims) {
      html += section(
        "Result images",
        `<div class="annot-pair">${annotated(refSrc, refDims, { maxH: 150, marks: box1 ? [{ box: box1, tone }] : [], caption: "Reference" })}${annotated(candSrc, candDims, { maxH: 150, marks: box2 ? [{ box: box2, tone }] : [], caption: "Candidate" })}</div>`
      )
    }
    return html + warnings(r)
  }

  /* -------------------------------------------------------------- documents */

  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
  function fmtDate(v) {
    if (!DATE_RE.test(v)) return v
    const [y, m, d] = v.split("-").map(Number)
    return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
  }
  function isPastDate(v) {
    if (!DATE_RE.test(v)) return false
    const [y, m, d] = v.split("-").map(Number)
    return new Date(y, m - 1, d).getTime() < Date.now()
  }

  /** Clean the fields map: drop empties and case-insensitive duplicates, keep insertion order. */
  function cleanFields(raw) {
    const seen = new Set()
    const out = {}
    Object.entries(rec(raw) || {}).forEach(([k, v]) => {
      const low = k.toLowerCase()
      if (v == null || v === "" || seen.has(low)) return
      seen.add(low)
      out[k] = typeof v === "object" ? JSON.stringify(v) : String(v)
    })
    return out
  }

  function dataUrl(b64) {
    const s = str(b64)
    if (!s) return null
    return s.startsWith("data:") ? s : "data:image/jpeg;base64," + s
  }

  function fieldRows(fields, keys, labels) {
    const rows = keys.filter((k) => fields[k] != null && fields[k] !== "")
    if (!rows.length) return ""
    return `<dl class="fields">${rows
      .map((key) => {
        const value = fields[key]
        const label = (labels && labels[key]) || prettyLabel(key.replace(/^MRZ\./, ""))
        const expired = /expiry|expir/i.test(key) && isPastDate(value)
        return `<button class="field" data-action="copy-field" data-value="${esc(value)}" data-label="${esc(label.toLowerCase())}" title="Click to copy">
          <dt>${esc(label)}</dt>
          <dd>${expired ? '<span class="expired-tag">Expired</span>' : ""}${esc(fmtDate(value))}${icon("copy", "sm")}</dd>
        </button>`
      })
      .join("")}</dl>`
  }

  async function docReadView(r, slots, slotLabels) {
    const fields = cleanFields(r.fields)
    const keys = Object.keys(fields)
    const get = (...names) => {
      for (const n of names) {
        if (fields[n] != null && fields[n] !== "") return fields[n]
        const mrz = "MRZ." + n
        if (fields[mrz] != null && fields[mrz] !== "") return fields[mrz]
      }
      return null
    }
    const docName = str(r.document_name) || get("documentName", "Document Name")
    const country = str(r.issuing_state_code) ? "" : get("issuingStateName", "nationality")
    if (str(r.status) !== "ok" && !keys.length) {
      return hero({ tone: "warning", icon: "idCard", title: "No document recognized", subtitle: "Use a flat, well-lit photo of the whole document." })
    }
    const images = rec(r.images) || {}
    const portrait = dataUrl(images.portrait_base64)
    const docCrop = dataUrl(images.document_base64)
    const name = (get("surnameAndGivenNames") || [get("surname"), get("givenNames")].filter(Boolean).join(" ") || "Name not read").replace(/\s+/g, " ").trim()
    const facts = [
      ["documentNumber", get("documentNumber")],
      ["dateOfBirth", get("dateOfBirth")],
      ["sex", get("sex")],
      ["nationality", get("nationality")],
      ["dateOfIssue", get("dateOfIssue")],
      ["dateOfExpiry", get("dateOfExpiry")],
    ].filter(([, v]) => v != null)
    const factLabel = { documentNumber: "Document no.", dateOfBirth: "Date of birth", sex: "Sex", nationality: "Nationality", dateOfIssue: "Issued", dateOfExpiry: "Expires" }
    const expired = r.is_expired === true || isPastDate(str(get("dateOfExpiry")))
    const badges = [expired ? '<span class="pill tone-danger">' + icon("alert", "sm") + "Expired</span>" : "", r.is_specimen === true ? '<span class="pill tone-warning">' + icon("alert", "sm") + "Specimen</span>" : ""].join("")

    let html = hero({
      tone: "brand",
      icon: "idCard",
      eyebrow: country || "ID document",
      title: docName || "Document recognized",
      subtitle: `${keys.filter((k) => !/^MRZ\./.test(k)).length} fields read${r.pii_redacted ? " · values masked" : ""}`,
      extra: badges,
    })

    html += `<div class="card idcard">
      ${portrait ? `<img class="idcard-photo" src="${esc(portrait)}" alt="Portrait from the document">` : `<div class="idcard-photo empty-photo">${icon("scanFace", "xl")}</div>`}
      <div class="idcard-body">
        <p class="sec-title">Holder</p>
        <p class="idcard-name">${esc(name)}</p>
        <dl class="facts">${facts
          .map(([k, v]) => {
            const exp = k === "dateOfExpiry" && isPastDate(v)
            return `<div><dt>${esc(factLabel[k])}</dt><dd class="${exp ? "expired" : ""}">${esc(fmtDate(v))}${exp ? " · expired" : ""}</dd></div>`
          })
          .join("")}</dl>
      </div>
    </div>`

    // document authenticity (best-effort /documents/liveness second call)
    const auth = rec(r._authenticity)
    if (auth) {
      const adec = str(auth.decision)
      const genuine = adec === "genuine"
      const atone = genuine ? "success" : adec ? "danger" : "warning"
      const ascores = rec(auth.scores) || {}
      const ATTACK_LABEL = { portrait_replacement: "Portrait authenticity", printed_copy: "Print-out check", screen_replay: "Screen-replay check" }
      const svals = Object.keys(ascores).filter((k) => typeof ascores[k] === "number")
      const conf = svals.length ? Math.min.apply(null, svals.map((k) => ascores[k])) : null
      const flagged = Array.isArray(auth.flagged) ? auth.flagged : []
      const scoreRows = svals.map((k) => `<div><dt>${esc(ATTACK_LABEL[k] || k)}</dt><dd>${pct(ascores[k], 0)}</dd></div>`).join("")
      html += section(
        "Document authenticity",
        `<div class="card pad tone-${atone}">
           <div class="auth-row">
             <div class="auth-copy">
               <span class="pill tone-${atone}">${icon(genuine ? "shieldCheck" : "shieldAlert", "sm")} ${esc(genuine ? "Genuine document" : adec ? "Possible spoof" : "Not assessed")}</span>
               <p class="note">${flagged.length ? "Flagged: " + flagged.map(esc).join(", ") : "No tampering, print-out or screen-replay signals detected."}</p>
             </div>
             ${conf != null ? statValue(Math.round(conf * 100), "%", "genuine", atone) : ""}
           </div>
           ${scoreRows ? `<dl class="facts wide auth-scores">${scoreRows}</dl>` : ""}
         </div>`
      )
    }

    if (docCrop) {
      const dims = await loadDims(docCrop)
      if (dims) html += section("Document image", annotated(docCrop, dims, { maxH: 240, caption: "Document as located and cropped by the engine." }))
    }

    const HOLDER = ["surname", "givenNames", "MRZ.dateOfBirth", "MRZ.sex", "nationality", "nationalityCode", "placeOfBirth", "height", "academicTitle"]
    const DOCUMENT = ["documentNumber", "documentStatus", "dateOfIssue", "dateOfExpiry", "authority", "issuingStateName", "issuingStateCode", "cardAccessNumber", "yearsSinceIssue", "remainderTerm"]
    const LABELS = { "MRZ.dateOfBirth": "Date of birth", "MRZ.sex": "Sex" }
    html += section("Holder details", fieldRows(fields, HOLDER, LABELS))
    html += section("Document details", fieldRows(fields, DOCUMENT, LABELS))
    const mrzKeys = keys.filter((k) => /^MRZ\./.test(k) && !HOLDER.includes(k) && !/check ?digit|checksum|docformat|mrzformat|printposition|symbolsparam|textualfilling|stainmrz|contrastprint|validstate|remainderterm/i.test(k))
    if (mrzKeys.length) html += section("Machine-readable zone (MRZ)", fieldRows(fields, mrzKeys, LABELS))
    const used = new Set([...HOLDER, ...DOCUMENT, ...keys.filter((k) => /^MRZ\./.test(k))])
    const other = keys.filter((k) => !used.has(k))
    if (other.length) html += section("Other fields", fieldRows(fields, other, LABELS))

    const crops = [["Portrait", portrait], ["Document", docCrop]].filter(([, v]) => v)
    if (crops.length) {
      html += section(
        "Extracted images",
        `<div class="crops">${crops
          .map(([label, srcUrl]) => `<figure><div class="crop-img checker"><img src="${esc(srcUrl)}" alt="${esc(label)}"></div><figcaption>${esc(label)}</figcaption></figure>`)
          .join("")}</div>`
      )
    }
    return html + warnings(r)
  }

  /* ----------------------------------------------------------------- verify */

  async function verifyView(r, slots) {
    const decision = str(r.decision)
    const checkRows = list(r.checks).map((c) => ({
      title: prettyLabel(str(c.name)),
      status: c.passed === true ? "pass" : c.passed === false ? "fail" : "skip",
      detail: str(c.detail),
    }))
    const t = tally(checkRows)
    const tone = decision === "pass" ? "success" : decision === "fail" ? "danger" : "warning"
    const docSrc = previewOf(slots, 0)
    const selfieSrc = previewOf(slots, 1)
    const [docDims, selfieDims] = await Promise.all([loadDims(docSrc), loadDims(selfieSrc)])
    const fm = rec(r.face_match) || {}
    const sim = num(fm.similarity)
    const fmThr = num(rec(fm.policy) && fm.policy.threshold)
    const selfieLive = rec(r.selfie_liveness) || {}
    const docLive = rec(r.document_liveness) || {}

    let html = hero({
      tone,
      icon: decision === "pass" ? "shieldCheck" : decision === "fail" ? "shieldAlert" : "shieldQuestion",
      eyebrow: "Identity verification · one call",
      title: decision === "pass" ? "Identity verified" : decision === "fail" ? "Not verified" : "Needs review",
      subtitle: `${t.passed} of ${t.total} checks passed`,
      metric: ring(t.total ? t.passed / t.total : 0, { tone, label: "Checks" }),
    })

    if (sim != null && docSrc && docDims && selfieSrc && selfieDims) {
      const mtone = fm.decision === "match" ? "success" : "danger"
      html += `<div class="card match-pair tone-${mtone}">
        <div class="match-face">${faceThumb(selfieSrc, selfieDims, null, 96)}Selfie</div>
        <div class="match-link"><span class="circle">${icon("arrows")}</span><b>${pct(sim, 1)}</b></div>
        <div class="match-face">${faceThumb(docSrc, docDims, null, 96)}Document</div>
      </div>`
    }

    html += section("Checks", checkList(checkRows), `${t.passed}/${t.total} passed`)

    const scores = [
      ["Selfie liveness", num(selfieLive.score), str(selfieLive.decision)],
      ["Document liveness", num(docLive.score), str(docLive.decision)],
      ["Face match", sim, str(fm.decision)],
    ].filter(([, v]) => v != null)
    if (scores.length) {
      html += section(
        "Scores",
        `<div class="card pad stack" style="gap:12px">${scores
          .map(([label, v, dec]) => {
            const stone = /live|match|genuine|pass/i.test(dec) ? "success" : "danger"
            return `<div><div class="score-line"><span>${esc(label)}${dec ? ` · ${esc(dec)}` : ""}</span><b>${pct(v, 2)}</b></div>${meter(v, { tone: stone, thin: true })}</div>`
          })
          .join("")}</div>`
      )
    }

    const doc = rec(r.document)
    if (doc) {
      const fields = cleanFields(doc.fields)
      const get = (...names) => {
        for (const n of names) {
          if (fields[n]) return fields[n]
          if (fields["MRZ." + n]) return fields["MRZ." + n]
        }
        return null
      }
      const name = (get("surnameAndGivenNames") || [get("surname"), get("givenNames")].filter(Boolean).join(" ") || "").replace(/\s+/g, " ").trim()
      const facts = [
        ["Document", str(doc.document_name)],
        ["Name", name],
        ["Document no.", get("documentNumber")],
        ["Date of birth", get("dateOfBirth")],
        ["Expires", get("dateOfExpiry")],
      ].filter(([, v]) => v)
      if (facts.length) {
        html += section(
          "Document on file",
          `<div class="card pad"><dl class="facts wide">${facts
            .map(([l, v]) => `<div><dt>${esc(l)}</dt><dd>${esc(fmtDate(str(v)))}</dd></div>`)
            .join("")}</dl></div>`
        )
      }
    }
    return html + warnings(r)
  }

  /* ======================================================================== */
  /*                                 API status                               */
  /* ======================================================================== */

  async function pingApi(timeoutMs) {
    const started = performance.now()
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const response = await fetch(API + "/health", { signal: controller.signal, cache: "no-store" })
      if (!response.ok) throw new Error("HTTP " + response.status)
      return Math.round(performance.now() - started)
    } finally {
      clearTimeout(timer)
    }
  }

  async function checkApi() {
    const pill = document.getElementById("fp-api")
    const text = document.getElementById("fp-api-text")
    if (!pill || !text) return
    pill.className = "api-pill is-checking hide-sm"
    text.textContent = "Checking API…"
    // The API host can be waking up on the first request, so allow a slow
    // first answer and retry once before reporting it as unreachable.
    for (const timeout of [12000, 12000]) {
      try {
        const ms = await pingApi(timeout)
        pill.className = "api-pill is-online hide-sm"
        text.textContent = `API online · ${ms} ms`
        return
      } catch (error) {
        /* retry once */
      }
    }
    pill.className = "api-pill is-offline hide-sm"
    text.textContent = "API unreachable"
  }

  /* ======================================================================== */
  /*                                   Camera                                 */
  /* ======================================================================== */

  let cameraStream = null
  let cameraSlot = 0

  function stopCamera() {
    if (cameraStream) cameraStream.getTracks().forEach((track) => track.stop())
    cameraStream = null
  }

  async function openCamera(slot) {
    cameraSlot = slot
    const dialog = document.getElementById("fp-camera")
    const video = document.getElementById("fp-video")
    const err = document.getElementById("fp-cam-error")
    err.hidden = true
    video.hidden = false
    dialog.showModal()
    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: tool().group === "document" ? "environment" : "user", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      video.srcObject = cameraStream
      await video.play()
    } catch (error) {
      err.hidden = false
      video.hidden = true
    }
  }

  async function captureCamera() {
    const video = document.getElementById("fp-video")
    if (!video.videoWidth) return
    const canvas = document.createElement("canvas")
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext("2d").drawImage(video, 0, 0)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92))
    document.getElementById("fp-camera").close()
    if (blob) loadFile(cameraSlot, new File([blob], `camera-${Date.now()}.jpg`, { type: "image/jpeg" }))
  }

  /* ======================================================================== */
  /*                                   Events                                 */
  /* ======================================================================== */

  function bindEvents() {
    document.addEventListener("click", (event) => {
      const el = event.target.closest("[data-action]")
      if (!el || el.disabled) return
      const action = el.dataset.action
      const slot = el.dataset.slot != null ? Number(el.dataset.slot) : null
      const t = tool()
      if (slot != null && state.active[t.id] !== slot && action !== "clear") {
        state.active[t.id] = slot
        if (action === "activate") renderLeft()
      }
      if (action === "tool") {
        state.toolId = el.dataset.tool
        state.active[state.toolId] = firstEmpty(state.slots[state.toolId])
        state.view = "summary"
        closeSettings()
        renderTabs()
        renderLeft()
        renderResult()
      } else if (action === "settings") {
        openSettings()
      } else if (action === "settings-close") {
        closeSettings()
      } else if (action === "opt-reset") {
        const t = tool()
        if (t.group === "document") {
          state.docOptions[t.id] = cloneDocOptions(DEFAULT_DOC_OPTIONS)
          renderSettings()
          renderLeft()
        }
      } else if (action === "opt-toggle") {
        const key = el.dataset.key || ""
        const options = cloneDocOptions(docOptions())
        if (key.startsWith("response.")) {
          const module = key.slice("response.".length)
          options.response[module] = !options.response[module]
        } else if (key.startsWith("checks.")) {
          const check = key.slice("checks.".length)
          options.checks[check] = !options.checks[check]
        } else if (key in options && typeof options[key] === "boolean") {
          options[key] = !options[key]
        }
        patchDocOptions(options)
        renderSettings()
        renderLeft()
      } else if (action === "lang-focus" || action === "lang-toggle") {
        state.langOpen = action === "lang-toggle" ? !state.langOpen : true
        settingsFocusLang = true
        renderSettings()
      } else if (action === "lang-remove") {
        event.stopPropagation()
        const token = el.dataset.token
        patchDocOptions({ lang: docOptions().lang.filter((item) => item !== token) })
        settingsFocusLang = true
        renderSettings()
        renderLeft()
      } else if (action === "lang-pick") {
        event.stopPropagation()
        const token = el.dataset.token
        const current = docOptions().lang
        const next = current.includes(token) ? current.filter((item) => item !== token) : current.concat(token)
        patchDocOptions({ lang: next })
        state.langQuery = ""
        state.langOpen = true
        settingsFocusLang = true
        renderSettings()
        renderLeft()
      } else if (action === "browse") {
        event.stopPropagation()
        fileTarget = slot
        renderLeft()
        document.getElementById("fp-file").click()
      } else if (action === "camera") {
        renderLeft()
        openCamera(slot)
      } else if (action === "clear") {
        writeSlot(slot, null)
        state.active[t.id] = slot
        renderLeft()
        renderResult()
      } else if (action === "sample") {
        loadSample(state.active[t.id], samplesFor(t)[Number(el.dataset.index)])
      } else if (action === "run") {
        analyze()
      } else if (action === "view") {
        state.view = el.dataset.view
        renderResult()
      } else if (action === "copy-json") {
        const run = state.runs[t.id]
        if (run && run.raw != null) copyText(JSON.stringify(run.raw, null, 2), "JSON copied")
      } else if (action === "copy-field") {
        copyText(el.dataset.value, "Copied " + el.dataset.label)
      } else if (action === "theme") {
        const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark"
        document.documentElement.dataset.theme = next
        try {
          localStorage.setItem("fp-theme", next)
        } catch (error) {
          /* storage unavailable */
        }
      } else if (action === "cam-cancel") {
        document.getElementById("fp-camera").close()
      } else if (action === "cam-capture") {
        captureCamera()
      }
    })

    document.addEventListener("input", (event) => {
      const el = event.target.closest && event.target.closest("[data-action]")
      if (!el) return
      if (el.dataset.action === "lang-input") {
        state.langQuery = el.value
        state.langOpen = true
        settingsFocusLang = true
        renderSettings()
      } else if (el.dataset.action === "opt-number") {
        const key = el.dataset.key
        const min = Number(el.min || 0)
        const max = Number(el.max || 9999)
        let value = Number(el.value)
        if (!Number.isFinite(value)) value = DEFAULT_DOC_OPTIONS[key]
        value = Math.min(max, Math.max(min, Math.round(value)))
        patchDocOptions({ [key]: value })
        renderLeft()
      }
    })

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        const settings = document.getElementById("fp-settings")
        if (settings && settings.open && state.langOpen) {
          event.preventDefault()
          state.langOpen = false
          renderSettings()
        }
      }
    })

    document.getElementById("fp-camera").addEventListener("close", stopCamera)
    document.getElementById("fp-settings").addEventListener("close", () => {
      state.langOpen = false
      state.langQuery = ""
      renderLeft()
    })
    document.getElementById("fp-settings").addEventListener("click", (event) => {
      const dialog = event.currentTarget
      if (event.target === dialog) closeSettings()
    })

    document.getElementById("fp-file").addEventListener("change", (event) => {
      const file = event.target.files && event.target.files[0]
      if (file) loadFile(fileTarget, file)
      event.target.value = ""
    })

    document.addEventListener("dragstart", (event) => {
      const el = event.target.closest && event.target.closest(".sample")
      if (!el) return
      event.dataTransfer.setData(SAMPLE_TYPE, samplesFor(tool())[Number(el.dataset.index)])
      event.dataTransfer.effectAllowed = "copy"
    })
    document.addEventListener("dragover", (event) => {
      const stage = event.target.closest && event.target.closest("[data-drop]")
      if (!stage) return
      event.preventDefault()
      event.dataTransfer.dropEffect = "copy"
      stage.classList.add("drag-over")
    })
    document.addEventListener("dragleave", (event) => {
      const stage = event.target.closest && event.target.closest("[data-drop]")
      if (stage && !stage.contains(event.relatedTarget)) stage.classList.remove("drag-over")
    })
    document.addEventListener("drop", (event) => {
      const stage = event.target.closest && event.target.closest("[data-drop]")
      if (!stage) return
      event.preventDefault()
      stage.classList.remove("drag-over")
      const slot = Number(stage.dataset.drop)
      state.active[state.toolId] = slot
      const sample = event.dataTransfer.getData(SAMPLE_TYPE)
      if (sample && samplesFor(tool()).includes(sample)) {
        loadSample(slot, sample)
        return
      }
      const file = event.dataTransfer.files && event.dataTransfer.files[0]
      if (file) loadFile(slot, file)
    })

    window.addEventListener("keydown", (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault()
        analyze()
      }
    })

    window.addEventListener("paste", (event) => {
      const target = event.target
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return
      const item = Array.from((event.clipboardData && event.clipboardData.items) || []).find((i) => i.type.startsWith("image/"))
      const file = item && item.getAsFile()
      if (!file) return
      event.preventDefault()
      loadFile(state.active[state.toolId], file)
      toast("Image pasted")
    })
  }

  /* ======================================================================== */
  /*                                    Boot                                  */
  /* ======================================================================== */

  renderShell()
  renderTabs()
  renderLeft()
  renderResult()
  bindEvents()
  checkApi()
})()
