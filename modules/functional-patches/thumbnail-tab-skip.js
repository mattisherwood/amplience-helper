;(function () {
  "use strict"

  // Functional Patches › Skip thumbnail previews when tabbing (new UI)
  //
  // Each thumbnail card (content library, "Choose content" dialog) shows its
  // preview in an iframe. The app already stops it reacting to the mouse, but
  // Tab still moves into it and through every link and button inside, so
  // getting past one card can take many presses. Each card also has an
  // off-screen copy of itself (used as the drag image) that takes a Tab stop
  // of its own.
  //
  // This patch makes the preview iframes `inert` (no focus, and left out of
  // the accessibility tree, as it's only a picture of the item) and takes the
  // drag copy out of the Tab order. Tab then goes from card to card, through
  // each card's own buttons.
  //
  // Active only when both the Functional Patches toggle and this patch's own
  // toggle are on.

  const DEFAULT_SETTINGS = {
    functionalPatchesEnabled: true,
    thumbnailTabSkipEnabled: true,
  }

  // Marks what this patch changed, so turning it off can undo just that. On
  // a drag copy it holds the element's original tabindex.
  const MARK_ATTR = "data-amplience-tab-skip"

  // The preview iframe in a thumbnail card, and a card's off-screen drag copy.
  // If either stops matching, Tab behaves as it does natively.
  const PREVIEW_SELECTOR = '[data-testid="resource-card-shell"] iframe'
  const DRAG_COPY_SELECTOR = '[data-testid="resource-group-drag-preview"]'

  let settings = { ...DEFAULT_SETTINGS }
  let observer = null
  let scanQueued = false

  function isActive() {
    return Boolean(
      settings.functionalPatchesEnabled && settings.thumbnailTabSkipEnabled,
    )
  }

  function skipThumbnails() {
    scanQueued = false

    // Turned off since this scan was queued.
    if (!observer) {
      return
    }

    for (const iframe of document.querySelectorAll(
      `${PREVIEW_SELECTOR}:not([${MARK_ATTR}])`,
    )) {
      iframe.setAttribute(MARK_ATTR, "")
      iframe.inert = true
    }

    // tabindex rather than inert, so nothing about how the drag image is
    // drawn can change.
    for (const copy of document.querySelectorAll(
      `${DRAG_COPY_SELECTOR}:not([${MARK_ATTR}])`,
    )) {
      copy.setAttribute(MARK_ATTR, copy.getAttribute("tabindex") ?? "")
      copy.tabIndex = -1
    }
  }

  function restoreThumbnails() {
    for (const element of document.querySelectorAll(`[${MARK_ATTR}]`)) {
      if (element.tagName === "IFRAME") {
        element.inert = false
      } else {
        const tabindex = element.getAttribute(MARK_ATTR)
        if (tabindex) {
          element.setAttribute("tabindex", tabindex)
        } else {
          element.removeAttribute("tabindex")
        }
      }
      element.removeAttribute(MARK_ATTR)
    }
  }

  function scheduleScan() {
    if (!scanQueued) {
      scanQueued = true
      window.requestAnimationFrame(skipThumbnails)
    }
  }

  function start() {
    if (observer) {
      return
    }

    // Cards render late and re-render as you browse, so watch the DOM rather
    // than polling. Only new elements matter (attribute changes don't).
    observer = new MutationObserver(scheduleScan)
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    })

    scheduleScan()
  }

  function stop() {
    if (observer) {
      observer.disconnect()
      observer = null
    }

    restoreThumbnails()
  }

  function applySettings() {
    if (isActive()) {
      start()
    } else {
      stop()
    }
  }

  chrome.storage.sync.get(DEFAULT_SETTINGS, (stored) => {
    settings = stored
    applySettings()
  })

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") {
      return
    }

    let changed = false
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      if (changes[key]) {
        settings[key] = changes[key].newValue ?? DEFAULT_SETTINGS[key]
        changed = true
      }
    }

    if (changed) {
      applySettings()
    }
  })
})()
