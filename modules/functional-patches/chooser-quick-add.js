;(function () {
  "use strict"

  // Functional Patches › One-click add in the content chooser (new UI)
  //
  // In the new UI's "Choose content" dialog you have to click a card to select
  // it, then click "Add" in the dialog's header, even for a single item. The
  // classic UI had a "+" button in the middle of each card (shown on hover)
  // that did both in one click. This patch adds that button to the dialog's
  // cards (thumbs view only; the table view is left alone).
  //
  // The button goes through Amplience's own controls: it clicks the card (a
  // plain click selects only that card, replacing any other selection), then
  // clicks the dialog's "Add" button. So Amplience's own selection and add
  // handling run, and only the clicked item is added.
  //
  // Active only when both the Functional Patches toggle and this patch's own
  // toggle are on.

  const DEFAULT_SETTINGS = {
    functionalPatchesEnabled: true,
    chooserQuickAddEnabled: true,
  }

  const ROOT_ATTR = "data-amplience-chooser-quick-add"
  const BUTTON_CLASS = "amplience-chooser-quick-add"

  // The chooser's thumbs-view grid, and the cards in it. The same card is
  // used on the content library page, which has its own selection scope
  // ("content-items.library"), so this only matches the chooser. If either
  // selector stops matching, no buttons are added and the dialog works as
  // normal.
  const CARD_SELECTOR =
    '[data-selection-scope="content-items.chooser"] [data-testid="resource-card-shell"]'

  // How long to wait for the selection to update after clicking the card.
  const ADD_WAIT_MS = 1000
  const ADD_POLL_MS = 50

  const PLUS_ICON =
    '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false">' +
    '<path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
    "</svg>"

  let settings = { ...DEFAULT_SETTINGS }
  let observer = null
  let scanQueued = false

  function isActive() {
    return Boolean(
      settings.functionalPatchesEnabled && settings.chooserQuickAddEnabled,
    )
  }

  // Whether the app has re-rendered with only this card selected. Until then
  // "Add" may still be enabled by an earlier selection, and would add that
  // instead. Uses the dialog's "N selected" label, as the selection can
  // include cards on other pages; without the label, the card alone.
  function isOnlySelected(card) {
    if (card.dataset.selected !== "true") {
      return false
    }

    const drawer = card.closest(".mantine-Drawer-content")
    const count =
      drawer &&
      drawer.querySelector('[data-testid="content-item-chooser:selection"]')
    return !count || parseInt(count.textContent, 10) === 1
  }

  // The dialog's "Add" button, in the header of the drawer the card is in.
  // Matched by its label; if that changes, the card is still selected but
  // nothing is added, so the user can click "Add" themselves.
  function findAddButton(card) {
    const drawer = card.closest(".mantine-Drawer-content")
    const header = drawer && drawer.querySelector(".mantine-Drawer-header")
    if (!header) {
      return null
    }

    return (
      Array.from(header.querySelectorAll("button")).find(
        (button) => button.textContent.trim() === "Add",
      ) || null
    )
  }

  async function quickAdd(card) {
    card.click()

    // Wait for the app to re-render the selection before clicking "Add".
    for (let waited = 0; waited <= ADD_WAIT_MS; waited += ADD_POLL_MS) {
      const addButton = isOnlySelected(card) && findAddButton(card)
      if (addButton && !addButton.disabled) {
        addButton.click()
        return
      }
      await new Promise((resolve) => window.setTimeout(resolve, ADD_POLL_MS))
    }
  }

  // Keep the card's own handlers (selection, drag and drop, keyboard) from
  // also reacting to the button.
  function stopEvent(event) {
    event.stopPropagation()
  }

  function createButton(card) {
    const button = document.createElement("button")
    button.type = "button"
    button.className = BUTTON_CLASS
    button.title = "Add"
    button.setAttribute("aria-label", "Add this item")
    button.innerHTML = PLUS_ICON

    button.addEventListener("pointerdown", stopEvent)
    button.addEventListener("mousedown", stopEvent)
    button.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.stopPropagation()
      }
    })
    button.addEventListener("click", (event) => {
      event.preventDefault()
      event.stopPropagation()
      quickAdd(card)
    })

    return button
  }

  function addButtons() {
    scanQueued = false

    // Turned off since this scan was queued.
    if (!observer) {
      return
    }

    for (const card of document.querySelectorAll(CARD_SELECTOR)) {
      if (!card.querySelector(`:scope > .${BUTTON_CLASS}`)) {
        card.appendChild(createButton(card))
      }
    }
  }

  function scheduleScan() {
    if (!scanQueued) {
      scanQueued = true
      window.requestAnimationFrame(addButtons)
    }
  }

  function start() {
    if (observer) {
      return
    }

    document.documentElement.setAttribute(ROOT_ATTR, "enabled")

    // The dialog and its cards render late and re-render as you browse, so
    // watch the DOM rather than polling.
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

    document.documentElement.removeAttribute(ROOT_ATTR)
    document.querySelectorAll(`.${BUTTON_CLASS}`).forEach((button) => {
      button.remove()
    })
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
