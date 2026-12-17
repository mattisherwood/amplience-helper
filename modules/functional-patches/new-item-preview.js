;(function () {
  "use strict"

  // Functional Patches › Keep the preview closed until a new item is saved
  // (new UI)
  //
  // The new UI opens the Visualization panel on a brand-new item before it
  // has ever been saved, when there's nothing for it to show yet. The classic
  // UI only opened it once the item had been saved. This patch closes the
  // panel on a new, never-saved item, and opens it again once the item's
  // first save takes you to the saved item.
  //
  // It opens and closes the panel by clicking the app's own Preview button,
  // so the app's state stays in step. If you open the panel yourself on a new
  // item, it's left open.
  //
  // Active only when both the Functional Patches toggle and this patch's own
  // toggle are on.

  const DEFAULT_SETTINGS = {
    functionalPatchesEnabled: true,
    newItemPreviewEnabled: true,
  }

  // The editor's Preview (Visualization panel) button; aria-pressed is "true"
  // while the panel is open. If it stops matching, the panel behaves as it
  // does natively.
  const PREVIEW_BUTTON_SELECTOR = '[data-testid="icon-bar-tab-preview"]'

  // A new, never-saved item's editor URL ends .../content-items/new:new1~<type
  // id>~<repo id> (checked 2026-12-16). Once saved it becomes the item's own
  // id (as in status-manager.nextgen.js).
  const NEW_ITEM_PATH_PATTERN = /\/content-items\/(?:editor:)?new:/
  const SAVED_ITEM_PATH_PATTERN =
    /\/content-items\/(?:editor:)?[0-9a-f-]{36}(?:[~/?#]|$)/i

  let settings = { ...DEFAULT_SETTINGS }
  let observer = null
  let checkQueued = false

  // The new item we've already handled, so the panel is only closed once
  // per item and opening it yourself sticks.
  let handledPath = null
  // Whether we closed the panel on the current new item, so we know to open
  // it again after its first save.
  let closedByUs = false
  // Whether we were on a new item at the last check (to spot the first save).
  let wasNewItem = false

  function isActive() {
    return Boolean(
      settings.functionalPatchesEnabled && settings.newItemPreviewEnabled,
    )
  }

  function getPreviewButton() {
    return document.querySelector(PREVIEW_BUTTON_SELECTOR)
  }

  function isOpen(button) {
    return button.getAttribute("aria-pressed") === "true"
  }

  function check() {
    checkQueued = false

    // Turned off since this check was queued.
    if (!observer) {
      return
    }

    const path = window.location.pathname
    const button = getPreviewButton()

    if (NEW_ITEM_PATH_PATTERN.test(path)) {
      wasNewItem = true

      // Wait for the editor to render the button.
      if (!button) {
        return
      }

      if (path !== handledPath) {
        handledPath = path
        closedByUs = isOpen(button)
        if (closedByUs) {
          button.click()
        }
      } else if (closedByUs && isOpen(button)) {
        // Opened by hand: leave it as it is after saving too.
        closedByUs = false
      }
      return
    }

    // Straight from the new item to a saved one: that was its first save.
    if (wasNewItem && closedByUs && SAVED_ITEM_PATH_PATTERN.test(path)) {
      // Wait for the saved item's editor to render the button.
      if (!button) {
        return
      }
      if (!isOpen(button)) {
        button.click()
      }
    }

    wasNewItem = false
    closedByUs = false
    handledPath = null
  }

  function scheduleCheck() {
    if (!checkQueued) {
      checkQueued = true
      window.requestAnimationFrame(check)
    }
  }

  function start() {
    if (observer) {
      return
    }

    handledPath = null
    closedByUs = false
    wasNewItem = false

    // Amplience is an SPA: the editor renders late and route changes swap it
    // in place, so watch the DOM (which re-renders on each route change)
    // rather than polling.
    observer = new MutationObserver(scheduleCheck)
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-pressed"],
    })

    scheduleCheck()
  }

  function stop() {
    if (observer) {
      observer.disconnect()
      observer = null
    }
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
